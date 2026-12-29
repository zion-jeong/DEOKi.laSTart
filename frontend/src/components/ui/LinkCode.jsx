import { Clock, Copy, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";

import { reissueLinkCode } from "../../api/auth.js";
import Button from "./Button.jsx";
import ConfirmDialog from "./ConfirmDialog.jsx";
import Notice from "./Notice.jsx";

/** "123456" → "123 456" (읽기 쉽게 반씩) */
const halves = (code) => `${code.slice(0, code.length / 2)} ${code.slice(code.length / 2)}`;

/**
 * 보호자 연결 코드 + 재발급 · 복사. 가입 완료와 보호자 추가 창에서 같이 써요.
 * data: { code, expires_in(남은 초) }. 시간 안에 보호자가 입력하면 승인 없이 바로 연결돼요.
 * 서버가 expires_in을 안 주면(지금 서버) 시간제한이 없는 코드라서 시간을 보여주지 않아요.
 * 재발급하면 이전 코드로는 연결할 수 없어요 (이미 연결된 보호자는 그대로).
 */
export default function LinkCode({ data }) {
  const [{ code, until }, setIssued] = useState(() => withDeadline(data));
  const left = useSecondsLeft(until);
  const expired = left === 0;
  const [toast, setToast] = useState("");
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState("");

  const copy = async () => {
    setError("");
    try {
      await navigator.clipboard.writeText(code);
      setToast("코드를 복사했어요");
    } catch {
      setError("복사하지 못했어요. 코드를 직접 알려 주세요.");
    }
  };

  const reissue = async () => {
    setIssued(withDeadline(await reissueLinkCode()));
    setAsking(false);
    setToast("새 코드를 받았어요");
  };

  const renew = () => {
    setError("");
    reissue().catch((failure) => setError(failure.message));
  };

  return (
    <section aria-label="내 연결 코드" className="flex w-full flex-col items-center gap-2xl text-center">
      <p
        className={`w-full max-w-[340px] rounded-2xl bg-brand-subtle px-md py-lg font-bold whitespace-nowrap ${expired ? "text-ink-disabled line-through" : "text-brand-dark"} ${
          code.length > 6 ? "text-[32px] tracking-[0.08em]" : "text-number tracking-[0.2em]"
        }`}
        aria-label={`연결 코드 ${code.split("").join(" ")}`}
      >
        {halves(code)}
      </p>
      {left !== null && <TimeLeft seconds={left} />}
      {expired ? (
        <Button onClick={renew}>새 코드 받기</Button>
      ) : (
        <div className="flex gap-3xl">
          <RoundButton icon={RefreshCw} label="코드 재발급" onClick={() => setAsking(true)} />
          <RoundButton icon={Copy} label="코드 복사" onClick={copy} />
        </div>
      )}
      <p role="status" className="min-h-[18px] text-caption font-medium text-ok-text">
        {toast}
      </p>
      {error && <Notice>{error}</Notice>}
      {asking && (
        <ConfirmDialog
          title="코드를 다시 받을까요?"
          desc="지금 코드는 쓸 수 없게 돼요."
          confirm="재발급"
          onConfirm={reissue}
          onClose={() => setAsking(false)}
        />
      )}
    </section>
  );
}

/** 받은 순간부터 재요. 휴대폰 시계가 서버와 달라도 남은 시간이 맞아요 */
const withDeadline = ({ code, expires_in: seconds }) => ({
  code,
  until: typeof seconds === "number" ? Date.now() + seconds * 1000 : null,
});

/** 남은 초. 시간제한이 없으면 null */
function useSecondsLeft(until) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (until === null) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [until]);
  return until === null ? null : Math.max(0, Math.ceil((until - now) / 1000));
}

/** 남은 시간 "2:59". 늘 빨간색 */
function TimeLeft({ seconds }) {
  if (seconds === 0) {
    return (
      <p role="alert" className="text-body font-medium text-sos">
        시간이 지났어요. 새 코드를 받아 주세요
      </p>
    );
  }
  return (
    <div className="flex flex-col items-center gap-xs">
      <p role="timer" aria-label={`남은 시간 ${Math.floor(seconds / 60)}분 ${seconds % 60}초`} className="flex items-center gap-sm text-title1 font-bold text-sos">
        <Clock size={22} aria-hidden />
        {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
      </p>
      <p className="text-body text-muted">시간 안에 보호자 화면에 입력해주세요</p>
    </div>
  );
}

function RoundButton({ icon: Icon, label, onClick }) {
  return (
    <button type="button" onClick={onClick} className="flex cursor-pointer flex-col items-center gap-sm">
      <span className="flex size-[56px] items-center justify-center rounded-full bg-brand-subtle text-brand-dark">
        <Icon size={26} aria-hidden />
      </span>
      <span className="text-caption text-muted">{label}</span>
    </button>
  );
}
