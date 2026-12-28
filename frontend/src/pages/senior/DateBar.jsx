import { ChevronLeft, ChevronRight } from "lucide-react";

/* 상단바 아래 날짜 줄 (Figma: top-bar/날짜). 화살표가 없으면 기간만 보여줘요 */
export default function DateBar({ children, onPrev, onNext }) {
  const arrow =
    "flex size-[40px] shrink-0 cursor-pointer items-center justify-center rounded-full border border-line bg-page text-ink disabled:cursor-default disabled:text-line-strong";
  const moving = Boolean(onPrev);
  return (
    <div className="flex min-h-[56px] items-center justify-between gap-sm border-b border-line bg-subtle px-md">
      {moving && (
        <button type="button" aria-label="전날 보기" onClick={onPrev} className={arrow}>
          <ChevronLeft size={20} aria-hidden />
        </button>
      )}
      <p className="flex-1 text-center text-body font-medium text-ink" aria-live="polite">
        {children}
      </p>
      {moving && (
        <button type="button" aria-label="다음 날 보기" disabled={!onNext} onClick={onNext ?? undefined} className={arrow}>
          <ChevronRight size={20} aria-hidden />
        </button>
      )}
    </div>
  );
}
