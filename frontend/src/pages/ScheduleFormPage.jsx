import { Calendar, Clock } from "lucide-react";
import { useCallback, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";

import { addSchedule, deleteSchedule, fetchSchedules, kindOf, KINDS, updateSchedule } from "../api/schedules.js";
import Button from "../components/ui/Button.jsx";
import ConfirmDialog from "../components/ui/ConfirmDialog.jsx";
import { Chips } from "../components/ui/controls.jsx";
import Notice from "../components/ui/Notice.jsx";
import { ButtonPair, Page } from "../components/ui/Screen.jsx";
import { LoadState } from "../components/ui/States.jsx";
import TextField from "../components/ui/TextField.jsx";
import { DateSheet, TimeSheet } from "../components/ui/WheelSheet.jsx";
import { useSubject } from "../hooks/useCare.js";
import { useLoad } from "../hooks/useLoad.js";
import { isDateKey, shiftDay, todayKey } from "./senior/dailyReport.js";
import { formatDateKey, keysBetween } from "./senior/sensorUsage.js";

const REPEATS = [
  { value: "none", label: "안 함" },
  { value: "daily", label: "매일" },
  { value: "weekly", label: "요일 고르기" },
];
// 월요일부터 보여주고, 값은 일요일이 0
const DAYS = [
  [1, "월"],
  [2, "화"],
  [3, "수"],
  [4, "목"],
  [5, "금"],
  [6, "토"],
  [0, "일"],
];
const nothing = async () => null;

/* 일정 추가 · 수정 (Figma: 647:4697 · 4717 · 4785). 보호자는 주보호자만 바꿀 수 있어요 */
export default function ScheduleFormPage() {
  const { scheduleId } = useParams();
  const [params] = useSearchParams();
  const { linkId, guardian, canEdit } = useSubject();
  const date = isDateKey(params.get("date")) ? params.get("date") : todayKey();
  const load = useCallback(async () => {
    if (!scheduleId) return nothing();
    const found = (await fetchSchedules(date, date, linkId)).find((s) => String(s.schedule_id) === scheduleId);
    if (!found) throw new Error("일정을 찾지 못했어요. 이미 지워졌을 수 있어요.");
    return found;
  }, [scheduleId, date, linkId]);
  const state = useLoad(load);
  const title = scheduleId ? (guardian ? "일정 편집" : "일정 수정") : "일정 추가";

  if (!canEdit || state.loading || state.error) {
    return (
      <Page title={title} back>
        {canEdit ? <LoadState state={state}>{() => null}</LoadState> : <Notice>주보호자만 일정을 바꿀 수 있어요</Notice>}
      </Page>
    );
  }
  return (
    <ScheduleForm
      title={title}
      saved={state.data}
      date={date}
      linkId={linkId}
      calendar={guardian ? `/g/care/${linkId}/calendar` : "/my/calendar"}
    />
  );
}

function ScheduleForm({ title, saved, date, linkId, calendar }) {
  const navigate = useNavigate();
  const [form, setForm] = useState(
    () => saved ?? { kind: "medicine", date, time: "12:30", repeat: "none", weekdays: [], memo: "" },
  );
  const [sheet, setSheet] = useState(null); // "date" | "time" | "delete"
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (part) => {
    setForm({ ...form, ...part });
    setSheet(null);
  };

  const backTo = (key) => navigate(`${calendar}?date=${key}`, { replace: true });
  const save = async () => {
    setBusy(true);
    setError("");
    const body = {
      kind: form.kind,
      title: form.memo.trim() || kindOf(form.kind).label,
      memo: form.memo.trim(),
      date: form.date,
      time: form.time,
      repeat: form.repeat,
      weekdays: form.repeat === "weekly" ? form.weekdays : [],
    };
    try {
      if (saved) await updateSchedule(saved.schedule_id, body, linkId);
      else await addSchedule(body, linkId);
      backTo(form.date);
    } catch (failure) {
      setError(failure.message);
      setBusy(false);
    }
  };

  const valid = form.repeat !== "weekly" || form.weekdays.length > 0;
  const chosen = DAYS.filter(([d]) => form.weekdays.includes(d)).map(([, name]) => name);

  return (
    <Page
      title={title}
      back
      gap="gap-2xl"
      actions={
        <ButtonPair>
          <Button variant="secondary" onClick={() => navigate(-1)}>
            취소
          </Button>
          <Button disabled={!valid || busy} onClick={save}>
            저장하기
          </Button>
        </ButtonPair>
      }
    >
      {error && <Notice>{error}</Notice>}
      <Field label="항목">
        <Chips label="항목" options={KINDS} value={form.kind} onChange={(kind) => set({ kind })} />
      </Field>
      <TextField as="button" type="button" label="날짜" icon={Calendar} onClick={() => setSheet("date")}>
        {`${form.date.startsWith(todayKey().slice(0, 4)) ? "" : `${form.date.slice(0, 4)}년 `}${formatDateKey(form.date)}`}
      </TextField>
      <TextField as="button" type="button" label="시간" icon={Clock} onClick={() => setSheet("time")}>
        {form.time}
      </TextField>
      <Field label="반복">
        <Chips label="반복" options={REPEATS} value={form.repeat} onChange={(repeat) => set({ repeat })} />
        {form.repeat === "weekly" && (
          <>
            <div className="flex justify-between gap-xs" role="group" aria-label="요일">
              {DAYS.map(([day, name]) => {
                const on = form.weekdays.includes(day);
                return (
                  <button
                    key={day}
                    type="button"
                    aria-pressed={on}
                    onClick={() =>
                      set({ weekdays: on ? form.weekdays.filter((d) => d !== day) : [...form.weekdays, day] })
                    }
                    className={`flex size-[44px] cursor-pointer items-center justify-center rounded-full text-body ${
                      on ? "bg-brand-soft font-bold text-brand-dark" : "bg-fill font-medium text-muted"
                    }`}
                  >
                    {name}
                  </button>
                );
              })}
            </div>
            <p className="text-caption text-muted">
              {chosen.length ? `매주 ${chosen.join(" · ")} 알림` : "요일을 하나 이상 골라 주세요"}
            </p>
          </>
        )}
      </Field>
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
        <button
          type="button"
          onClick={() => setSheet("delete")}
          className="mx-auto cursor-pointer p-md text-body font-medium text-sos"
        >
          일정 삭제
        </button>
      )}

      {sheet === "date" && (
        <DateSheet
          keys={keysBetween({ min: shiftDay(todayKey(), -31), max: shiftDay(todayKey(), 365) })}
          initial={form.date}
          onClose={() => setSheet(null)}
          onDone={(key) => set({ date: key })}
        />
      )}
      {sheet === "time" && (
        <TimeSheet initial={form.time} onClose={() => setSheet(null)} onDone={(time) => set({ time })} />
      )}
      {sheet === "delete" && (
        <ConfirmDialog
          title="일정을 지울까요?"
          desc={saved.repeat === "none" ? undefined : "반복되는 날도 모두 지워져요."}
          confirm="삭제"
          variant="danger"
          cancelVariant="dangerLine"
          onConfirm={async () => {
            await deleteSchedule(saved.schedule_id, linkId);
            backTo(form.date);
          }}
          onClose={() => setSheet(null)}
        />
      )}
    </Page>
  );
}

function Field({ label, children }) {
  return (
    <div className="flex flex-col gap-sm">
      <p className="text-body font-medium text-ink">{label}</p>
      {children}
    </div>
  );
}
