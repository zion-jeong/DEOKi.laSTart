import { useEffect } from "react";

/* Figma: Overlay/어둡게 (266:552) + 아래에서 올라오는 시트 */
export default function BottomSheet({ open, onClose, children, label }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && onClose?.();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-40 mx-auto flex max-w-[448px] flex-col justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={label}
    >
      <div className="absolute inset-0 bg-dim" onClick={onClose} />
      <div className="relative rounded-t-2xl bg-page px-2xl pt-md pb-safe">
        <div className="mx-auto mb-lg h-[4px] w-[40px] rounded-full bg-line-strong" />
        {children}
      </div>
    </div>
  );
}
