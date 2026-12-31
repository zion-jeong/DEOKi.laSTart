import { ChevronLeft, ChevronRight } from "lucide-react";

import { IconButton } from "../../components/ui/TopBar.jsx";

/* 상단바 아래 날짜 줄 (하루씩 넘겨요). onNext가 없으면 다음 날로 못 가요 */
export default function DateBar({ children, onPrev, onNext }) {
  return (
    <div className="flex min-h-[56px] items-center border-b border-line-strong bg-subtle px-sm">
      <Arrow label="전날 보기" icon={ChevronLeft} onClick={onPrev} />
      <p className="flex-1 text-center text-body font-medium text-ink" aria-live="polite">
        {children}
      </p>
      <Arrow label="다음 날 보기" icon={ChevronRight} onClick={onNext} />
    </div>
  );
}

const Arrow = ({ label, icon: Icon, onClick }) => (
  <IconButton label={label} disabled={!onClick} onClick={onClick ?? undefined} className="size-[48px]! disabled:cursor-default disabled:text-line-strong">
    <Icon size={24} aria-hidden />
  </IconButton>
);
