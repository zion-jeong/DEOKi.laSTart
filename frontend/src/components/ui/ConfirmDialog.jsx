import { useState } from "react";

import { useEscape } from "./BottomSheet.jsx";
import Button from "./Button.jsx";
import Notice from "./Notice.jsx";

/*
 * 가운데 확인창 (Figma: 로그아웃 확인 · 주보호자 바꾸기 · 탈퇴)
 * onConfirm이 오류를 던지면 창을 닫지 않고 문구를 보여줘요.
 */
export default function ConfirmDialog({
  title,
  desc,
  confirm,
  cancel = "취소",
  variant = "primary",
  cancelVariant = "secondary",
  onConfirm,
  onClose,
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEscape(true, onClose);

  const run = async () => {
    setBusy(true);
    setError("");
    try {
      await onConfirm();
    } catch (failure) {
      setError(failure.message);
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 mx-auto flex max-w-[448px] items-center justify-center px-3xl"
      role="alertdialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="absolute inset-0 bg-dim" onClick={busy ? undefined : onClose} />
      <div className="relative flex w-full max-w-[340px] flex-col gap-2xl rounded-2xl bg-page p-2xl shadow-[0_8px_24px_#00000033]">
        <div className="flex flex-col gap-sm">
          <h2 className="text-title2 font-bold text-ink">{title}</h2>
          {desc && <p className="text-body whitespace-pre-line text-muted">{desc}</p>}
        </div>
        {error && <Notice>{error}</Notice>}
        <div className="flex gap-sm">
          <Button variant={cancelVariant} size="md" onClick={onClose} autoFocus>
            {cancel}
          </Button>
          <Button variant={variant} size="md" onClick={run} disabled={busy}>
            {confirm}
          </Button>
        </div>
      </div>
    </div>
  );
}
