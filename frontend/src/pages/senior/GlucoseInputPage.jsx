// [백엔드 임시 화면] 12-22 백엔드가 생성한 임시 화면이에요. 기능 확인용이라 디자인은 프론트엔드에서 확인 · 수정해 주세요. (새 화면: 혈당 직접 입력)
import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { addManualReading } from "../../api/glucose.js";
import Button from "../../components/ui/Button.jsx";
import Notice from "../../components/ui/Notice.jsx";
import TextField from "../../components/ui/TextField.jsx";

// 서버와 같은 규칙: 케어센스 에어 측정 범위 40~500 mg/dL, 지난 24시간 안
const MIN_VALUE = 40;
const MAX_VALUE = 500;
const LOOKBACK_MS = 24 * 60 * 60 * 1000;

/** Date → <input type="datetime-local"> 값 (기기 시간대, 분 단위) */
function toLocalInput(date) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/*
 * 사용자 · 혈당 직접 입력 (Figma 준비 중이라 기능만 먼저 만든 화면)
 * 손끝 혈당측정기 등으로 잰 값을 넣어요. 구간(낮음 · 목표 · 높음 등)은 서버가 정해요.
 */
export default function GlucoseInputPage() {
  const navigate = useNavigate();
  // 화면을 연 시각 기준으로 고를 수 있는 범위를 정해요
  const [opened] = useState(() => new Date());
  const [value, setValue] = useState("");
  const [measuredAt, setMeasuredAt] = useState(() => toLocalInput(opened));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const number = Number(value);
  const valueOk = /^\d+$/.test(value) && number >= MIN_VALUE && number <= MAX_VALUE;
  const picked = new Date(measuredAt);
  const timeOk = !Number.isNaN(picked.getTime()) && picked >= new Date(opened.getTime() - LOOKBACK_MS);

  const submit = async (e) => {
    e.preventDefault();
    if (!valueOk || !timeOk || busy) return;
    setBusy(true);
    setError("");
    try {
      await addManualReading(number, picked);
      navigate("/home", { replace: true, state: { saved: true } });
    } catch (failure) {
      setError(failure.message);
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-xl px-lg pt-lg pb-2xl">
      {error && <Notice>{error}</Notice>}
      <TextField
        label="혈당 (mg/dL)"
        required
        inputMode="numeric"
        placeholder="예: 120"
        inputClassName="text-title2 font-bold"
        value={value}
        onChange={(e) => setValue(e.target.value.replace(/\D/g, "").slice(0, 3))}
        hint={
          value && !valueOk
            ? { tone: "error", text: `${MIN_VALUE}~${MAX_VALUE} 사이로 넣어 주세요` }
            : { tone: "info", text: `${MIN_VALUE}~${MAX_VALUE} mg/dL` }
        }
      />
      <TextField
        label="측정 시각"
        required
        type="datetime-local"
        min={toLocalInput(new Date(opened.getTime() - LOOKBACK_MS))}
        max={toLocalInput(opened)}
        value={measuredAt}
        onChange={(e) => setMeasuredAt(e.target.value)}
        hint={timeOk ? { tone: "info", text: "지난 24시간 안에서 고를 수 있어요" } : { tone: "error", text: "지난 24시간 안에서 골라 주세요" }}
      />
      <Button type="submit" disabled={!valueOk || !timeOk || busy}>
        {busy ? "저장하는 중" : "저장"}
      </Button>
    </form>
  );
}
