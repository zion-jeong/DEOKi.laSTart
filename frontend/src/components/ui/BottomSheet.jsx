import { useEffect } from "react";

/* Figma: Overlay/어둡게 (266:552) + 아래에서 올라오는 시트 */
export default function BottomSheet({ open = true, onClose, children, label }) {
  useEscape(open, onClose);
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-40 mx-auto flex max-w-[448px] flex-col justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={label}
    >
      <div className="absolute inset-0 bg-dim" onClick={onClose} />
      <div className="relative max-h-[90dvh] overflow-y-auto rounded-t-[20px] bg-page px-xl pt-md pb-safe">
        <div className="mx-auto mb-lg h-[4px] w-[40px] rounded-full bg-line-strong" />
        {children}
      </div>
    </div>
  );
}

/** 창이 열려 있을 때 Esc로 닫기 */
export function useEscape(open, onClose) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === "Escape" && onClose?.();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
}

/** 시트 맨 아래 "닫기" 글자 버튼 */
export function SheetClose({ onClick, children = "닫기" }) {
  return (
    <button type="button" onClick={onClick} className="mt-sm w-full cursor-pointer py-md text-title2 font-medium text-muted">
      {children}
    </button>
  );
}
