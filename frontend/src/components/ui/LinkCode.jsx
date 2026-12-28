import { Copy, RefreshCw } from "lucide-react";
import { useState } from "react";

import { reissueLinkCode } from "../../api/auth.js";
import ConfirmDialog from "./ConfirmDialog.jsx";
import Notice from "./Notice.jsx";

/** "1234567890" → "12345 67890" (읽기 쉽게 반씩) */
const halves = (code) => `${code.slice(0, code.length / 2)} ${code.slice(code.length / 2)}`;

/**
 * 보호자 연결 코드 + 재발급 · 복사. 가입 완료와 보호자 추가 창에서 같이 써요.
 * 재발급하면 이전 코드로는 새 요청을 못 해요 (연결된 보호자 · 대기 요청은 그대로).
 */
export default function LinkCode({ code, onChange }) {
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
    const data = await reissueLinkCode();
    onChange(data.code);
    setAsking(false);
    setToast("새 코드를 받았어요");
  };

  return (
    <section aria-label="내 연결 코드" className="flex w-full flex-col items-center gap-2xl text-center">
      <p
        className={`w-full max-w-[340px] rounded-2xl bg-brand-subtle px-md py-lg font-bold whitespace-nowrap text-brand-dark ${
          code.length > 6 ? "text-[32px] tracking-[0.08em]" : "text-number tracking-[0.2em]"
        }`}
        aria-label={`연결 코드 ${code.split("").join(" ")}`}
      >
        {halves(code)}
      </p>
      <div className="flex gap-3xl">
        <RoundButton icon={RefreshCw} label="코드 재발급" onClick={() => setAsking(true)} />
        <RoundButton icon={Copy} label="코드 복사" onClick={copy} />
      </div>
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
