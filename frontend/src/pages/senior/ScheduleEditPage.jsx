import { Clock } from "lucide-react";
import { useCallback, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";

import { addSchedule, deleteSchedule, fetchSchedules, kindOf, KINDS, updateSchedule } from "../../api/schedules.js";
import { spokenClock } from "../../components/charts/format.js";
import Button from "../../components/ui/Button.jsx";
import ConfirmDialog from "../../components/ui/ConfirmDialog.jsx";
import { OptionGrid, Toggle } from "../../components/ui/controls.jsx";
import Notice from "../../components/ui/Notice.jsx";
import { ButtonPair, Page } from "../../components/ui/Screen.jsx";
import { LoadState } from "../../components/ui/States.jsx";
import TextField from "../../components/ui/TextField.jsx";
import { EasyTimeSheet } from "../../components/ui/WheelSheet.jsx";
import { useLoad } from "../../hooks/useLoad.js";
import { isDateKey, todayKey } from "./dailyReport.js";

const DAY_NAMES = ["일", "월", "화", "수", "목", "금", "토"];

/* 사용자의 일정 추가 · 수정 (Figma 01 A′). 날짜는 오늘 일정에서 보던 날이에요. 보호자는 pages/ScheduleFormPage.jsx */
export default function ScheduleEditPage() {
  const { scheduleId } = useParams();
  const [params] = useSearchParams();
  const date = isDateKey(params.get("date")) ? params.get("date") : todayKey();
  const state = useLoad(
    useCallback(async () => {
      if (!scheduleId) return null;
      const found = (await fetchSchedules(date, date)).find((s) => String(s.schedule_id) === scheduleId);
      if (!found) throw new Error("일정을 찾지 못했어요. 이미 지워졌을 수 있어요.");
      return found;
    }, [scheduleId, date]),
  );
  const title = scheduleId ? "일정 수정" : "일정 추가";
  if (state.loading || state.error) {
    return (
      <Page title={title} back>
        <LoadState state={state}>{() => null}</LoadState>
      </Page>
    );
  }
  return <Form title={title} saved={state.data} date={date} />;
}

function Form({ title, saved, date }) {
  const navigate = useNavigate();
  const [form, setForm] = useState(() => saved ?? { kind: "medicine", time: "12:30", repeat: "none", weekdays: [], memo: "" });
  const [sheet, setSheet] = useState(null); // "time" | "delete"
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (part) => {
    setForm({ ...form, ...part });
    setSheet(null);
  };
  // 보호자가 요일을 골라 만든 일정은 사용자가 스위치를 만지기 전까지 그대로 둬요
  const weekly = form.repeat === "weekly";

  const leave = (message) => navigate(`/my/schedule?date=${date}`, { replace: true, state: { saved: message } });
  const save = async () => {
    setBusy(true);
    setError("");
    const memo = form.memo.trim();
    const kindName = kindOf(form.kind).label;
    // 항목과 메모를 안 바꿨으면 원래 이름을 그대로 둬요 (예: 아침 약)
    const same = saved && saved.kind === form.kind && saved.memo === memo;
    const body = {
      kind: form.kind,
      title: same ? saved.title : memo || kindName,
      memo,
      date: saved?.date ?? date,
      time: form.time,
      repeat: form.repeat,
      weekdays: weekly ? form.weekdays : [],
    };
    try {
      if (saved) await updateSchedule(saved.schedule_id, body);
      else await addSchedule(body);
      leave("일정을 저장했어요");
    } catch (failure) {
      setError(failure.message);
      setBusy(false);
    }
  };

  return (
    <Page
      title={title}
      back
      gap="gap-xl"
      className="px-2xl!"
      actions={
        <ButtonPair>
          <Button variant="secondary" onClick={() => navigate(-1)}>
            취소
          </Button>
          <Button disabled={busy} onClick={save}>
            저장하기
          </Button>
        </ButtonPair>
      }
    >
      {error && <Notice>{error}</Notice>}
      <div className="flex flex-col gap-sm">
        <p className="text-body font-medium text-ink">항목</p>
        <OptionGrid label="항목" options={KINDS} value={form.kind} onChange={(kind) => set({ kind })} />
      </div>
      <TextField as="button" type="button" label="시간" icon={Clock} onClick={() => setSheet("time")}>
        {spokenClock(form.time)}
      </TextField>
      <div className="rounded-xl border border-card-line px-lg py-sm">
        <Toggle
          plain
          label="매일 반복"
          desc={
            weekly
              ? `지금은 매주 ${[...form.weekdays].sort().map((d) => DAY_NAMES[d]).join(" · ")}요일에 알림`
              : "매일 같은 시간에 알림"
          }
          checked={form.repeat === "daily"}
          onChange={(on) => set({ repeat: on ? "daily" : "none" })}
        />
      </div>
      <TextField
        label="메모"
        placeholder="예) 당뇨약 1알"
        maxLength={30}
        value={form.memo}
        clearable
        onClear={() => set({ memo: "" })}
        onChange={(e) => set({ memo: e.target.value })}
      />
      {saved && (
        <button type="button" onClick={() => setSheet("delete")} className="mx-auto min-h-[48px] cursor-pointer px-lg text-body font-medium text-sos">
          일정 삭제
        </button>
      )}
      {sheet === "time" && <EasyTimeSheet initial={form.time} onClose={() => setSheet(null)} onDone={(time) => set({ time })} />}
      {sheet === "delete" && (
        <ConfirmDialog
          title="일정을 지울까요?"
          desc={saved.repeat === "none" ? undefined : "반복되는 날도 모두 지워져요."}
          confirm="삭제"
          variant="danger"
          cancelVariant="dangerLine"
          onConfirm={async () => {
            await deleteSchedule(saved.schedule_id);
            leave("일정을 지웠어요");
          }}
          onClose={() => setSheet(null)}
        />
      )}
    </Page>
  );
}
