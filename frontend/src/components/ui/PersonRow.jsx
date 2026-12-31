import { ChevronRight } from "lucide-react";

import { LevelBadge } from "./controls.jsx";
import { Avatar } from "./list.jsx";

/* 사람 한 줄 카드 (Figma: 보호자 연결 관리 · 돌보는 분 관리) */
export default function PersonRow({ person, onClick, right }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex min-h-[70px] w-full cursor-pointer items-center gap-md rounded-[14px] border bg-page px-lg py-md text-left active:bg-subtle ${
        person.level === "primary" ? "border-brand" : "border-line"
      }`}
    >
      <Avatar name={person.name} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-title2 font-bold text-ink">{person.name}님</span>
        {person.relation && <span className="text-sub text-muted">{person.relation}</span>}
      </span>
      {right ?? (
        <>
          <LevelBadge level={person.level} />
          <ChevronRight size={20} className="shrink-0 text-ink" aria-hidden />
        </>
      )}
    </button>
  );
}

/** 시트 안 큰 버튼 (주보호자로 바꾸기) */
export function SheetAction({ title, desc, tone = "brand", ...props }) {
  return (
    <button
      type="button"
      className={`flex min-h-[54px] w-full cursor-pointer flex-col justify-center rounded-xl px-lg py-md text-left disabled:opacity-40 ${
        tone === "danger" ? "text-sos active:bg-sos-subtle" : "bg-brand-subtle text-brand-dark active:bg-brand-soft"
      }`}
      {...props}
    >
      <span className="text-title2 font-bold">{title}</span>
      {desc && <span className="text-sub">{desc}</span>}
    </button>
  );
}
