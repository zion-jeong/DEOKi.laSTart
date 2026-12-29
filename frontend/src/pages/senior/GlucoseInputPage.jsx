import { Calendar, Clock } from "lucide-react";
import { useId, useState } from "react";
import { Navigate, useLocation, useNavigate, useParams } from "react-router-dom";

import { addManualReading, deleteReading, updateReading } from "../../api/glucose.js";
import Button from "../../components/ui/Button.jsx";
import ConfirmDialog from "../../components/ui/ConfirmDialog.jsx";
import { Chips } from "../../components/ui/controls.jsx";
import Notice from "../../components/ui/Notice.jsx";
import { ButtonPair, Page } from "../../components/ui/Screen.jsx";
import TextField from "../../components/ui/TextField.jsx";
import { DateSheet, TimeSheet } from "../../components/ui/WheelSheet.jsx";
import { clockText, dateKeyOf, dayRange, shiftDay, todayKey } from "./dailyReport.js";
import { formatDateKey } from "./sensorUsage.js";

// 서버와 같은 규칙: 케어센스 에어 측정 범위 40~500 mg/dL, 지난 24시간 안
const MIN_VALUE = 40;
const MAX_VALUE = 500;
const LOOKBACK_MS = 24 * 60 * 60 * 1000;

const MOMENTS = ["공복", "식전", "식후 2시간", "자기 전", "기타"].map((v) => ({ value: v, label: v }));

const toDate = (key, time) => {
  const [h, m] = time.split(":").map(Number);
  return new Date(dayRange(key).start.getTime() + (h * 60 + m) * 60 * 1000);
};

/* 혈당 직접 입력 · 수정 (Figma: 647:989~). 구간(낮음 · 목표 · 높음)은 서버가 정해요 */
export default function GlucoseInputPage() {
  const { readingId } = useParams();
  const { state } = useLocation();
  const saved = state?.reading;
  // 고칠 기록은 목록에서 넘겨받아요. 주소로 바로 들어오면 목록으로 보내요
  if (readingId && !saved) return <Navigate to="/my/glucose" replace />;
  return <InputForm readingId={readingId} saved={saved} />;
}

function InputForm({ readingId, saved }) {
  const navigate = useNavigate();
  const inputId = useId();
  const [opened] = useState(() => new Date());
  const start = saved ? new Date(saved.measured_at) : opened;
  const known = MOMENTS.some((m) => m.value === saved?.moment);
  const [value, setValue] = useState(saved ? String(saved.value_mg_dl) : "");
  const [date, setDate] = useState(() => dateKeyOf(start));
  const [time, setTime] = useState(() => clockText(start));
  const [moment, setMoment] = useState(saved?.moment ? (known ? saved.moment : "기타") : "공복");
  const [custom, setCustom] = useState(known ? "" : (saved?.moment ?? ""));
  const [sheet, setSheet] = useState(null); // "date" | "time" | "delete"
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const number = Number(value);
  const valueOk = number >= MIN_VALUE && number <= MAX_VALUE;
  const measuredAt = toDate(date, time);
  const timeOk =
    saved !== undefined || (measuredAt <= new Date(opened.getTime() + 60000) && measuredAt >= new Date(opened.getTime() - LOOKBACK_MS));

  const leave = (message) =>
    navigate(date === todayKey() ? "/my/glucose" : `/my/glucose?date=${date}`, { replace: true, state: { saved: message } });

  const save = async () => {
    setBusy(true);
    setError("");
    const reading = { value: number, measuredAt, moment: moment === "기타" ? custom.trim() || "기타" : moment };
    try {
      const result = readingId ? await updateReading(readingId, reading) : await addManualReading(reading);
      leave(result.moment ? "혈당을 저장했어요" : "혈당을 저장했어요. 측정 시점은 아직 저장되지 않아요");
    } catch (failure) {
      setError(failure.message);
      setBusy(false);
    }
  };

  const hint = value.length >= 2 && !valueOk ? `${MIN_VALUE}~${MAX_VALUE} 사이로 넣어 주세요` : "";
  return (
    <Page
      title="혈당 직접 입력"
      back
      gap="gap-2xl"
      actions={
        <ButtonPair>
          <Button variant="secondary" onClick={() => navigate(-1)}>
            취소
          </Button>
          <Button disabled={!valueOk || !timeOk || busy} onClick={save}>
            저장하기
          </Button>
        </ButtonPair>
      }
    >
      {error && <Notice>{error}</Notice>}
      <div className="flex flex-col gap-sm">
        <label htmlFor={inputId} className="text-title2 font-medium text-ink">
          혈당
        </label>
        <div
          className={`flex min-h-[96px] items-center justify-center gap-sm rounded-2xl border-2 ${hint ? "border-sos" : "border-brand-border"}`}
        >
          <input
            id={inputId}
            inputMode="numeric"
            autoFocus={!saved}
            placeholder="000"
            value={value}
            onChange={(e) => setValue(e.target.value.replace(/\D/g, "").slice(0, 3))}
            className="w-[7rem] bg-transparent text-center text-[3.5rem] leading-none font-bold text-ink outline-none placeholder:text-line-strong"
          />
          <span className="text-body text-muted">mg/dL</span>
        </div>
        {hint && <p className="text-caption text-sos">{hint}</p>}
      </div>
      <TextField as="button" type="button" label="날짜" icon={Calendar} onClick={() => setSheet("date")}>
        {formatDateKey(date)}
      </TextField>
      <TextField
        as="button"
        type="button"
        label="시간"
        icon={Clock}
        onClick={() => setSheet("time")}
        hint={timeOk ? null : { tone: "error", text: "지난 24시간 안에서 골라 주세요" }}
      >
        {time}
      </TextField>
      <div className="flex flex-col gap-sm">
        <p className="text-body font-medium text-ink">측정 시점</p>
        <Chips label="측정 시점" options={MOMENTS} value={moment} onChange={setMoment} />
        {moment === "기타" && (
          <TextField
            aria-label="측정 시점 직접 입력"
            className="mt-sm"
            placeholder="예) 운동 후"
            maxLength={20}
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
          />
        )}
      </div>
      {readingId && (
        <button
          type="button"
          onClick={() => setSheet("delete")}
          className="mx-auto cursor-pointer p-md text-body font-medium text-sos"
        >
          기록 삭제
        </button>
      )}

      {sheet === "date" && (
        <DateSheet
          keys={saved ? [date] : [shiftDay(todayKey(), -1), todayKey()]}
          initial={date}
          onClose={() => setSheet(null)}
          onDone={(key) => (setDate(key), setSheet(null))}
        />
      )}
      {sheet === "time" && (
        <TimeSheet initial={time} onClose={() => setSheet(null)} onDone={(v) => (setTime(v), setSheet(null))} />
      )}
      {sheet === "delete" && (
        <ConfirmDialog
          title="이 기록을 지울까요?"
          confirm="삭제"
          variant="danger"
          cancelVariant="dangerLine"
          onConfirm={async () => {
            await deleteReading(readingId);
            leave("기록을 지웠어요");
          }}
          onClose={() => setSheet(null)}
        />
      )}
    </Page>
  );
}
