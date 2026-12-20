import { Check } from "lucide-react";

/*
 * Figma: Segmented/둘 중 고르기 (49:156)
 * 고른 쪽은 흰 바탕 + 파란 굵은 글씨
 */
export function Segmented({ options, value, onChange }) {
  return (
    <div role="tablist" className="flex w-full gap-xs rounded-2xl bg-fill p-xs">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onChange(o.value)}
            className={`flex-1 rounded-xl py-md text-body transition-colors ${
              on ? "bg-page font-bold text-brand shadow-[0_1px_4px_#00000014]" : "font-medium text-muted"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** 밑줄 탭 (아이디 · 비밀번호 찾기) */
export function UnderlineTabs({ options, value, onChange }) {
  return (
    <div role="tablist" className="flex w-full border-b border-line">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onChange(o.value)}
            className={`-mb-px flex-1 border-b-2 py-md text-body ${
              on ? "border-brand font-bold text-brand" : "border-transparent font-medium text-muted"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/* Figma: Checkbox (48:145) — 28px 상자, 켜면 파란 바탕 + 흰 체크 */
export function Checkbox({ checked, onChange, children }) {
  return (
    <label className="flex cursor-pointer items-center gap-md py-md pr-xs">
      <input type="checkbox" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span
        className={`flex size-[28px] items-center justify-center rounded-lg peer-focus-visible:ring-2 peer-focus-visible:ring-brand/40 ${
          checked ? "bg-brand text-white" : "border-2 border-line-strong bg-page"
        }`}
      >
        {checked && <Check size={18} strokeWidth={3} />}
      </span>
      <span className="text-body font-medium text-ink">{children}</span>
    </label>
  );
}

/* Figma: Steps/회원가입 — "1 / 2 역할 고르기" + 막대 */
export function Steps({ current, total, label }) {
  return (
    <div className="flex w-full flex-col gap-sm">
      <p className="flex gap-sm text-caption">
        <span className="font-bold text-brand">
          {current} / {total}
        </span>
        <span className="font-medium text-muted">{label}</span>
      </p>
      <div className="flex w-full gap-sm">
        {Array.from({ length: total }, (_, i) => (
          <div key={i} className={`h-[6px] flex-1 rounded-full ${i < current ? "bg-brand" : "bg-line"}`} />
        ))}
      </div>
    </div>
  );
}

/* Figma: Card/역할 고르기 (48:169) */
export function RoleCard({ emoji, title, desc, selected, onSelect }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={`flex w-full items-center gap-lg rounded-2xl p-xl text-left transition-colors ${
        selected ? "border-2 border-brand bg-brand-soft" : "border border-line bg-page"
      }`}
    >
      <span
        className={`flex size-[52px] shrink-0 items-center justify-center rounded-full text-[26px] ${
          selected ? "bg-white" : "bg-fill"
        }`}
      >
        {emoji}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-xs">
        <span className="text-title2 font-bold text-ink">{title}</span>
        <span className="text-caption text-muted">{desc}</span>
      </span>
      <span
        className={`flex size-[24px] shrink-0 items-center justify-center rounded-full border-2 ${
          selected ? "border-brand" : "border-ink-disabled"
        }`}
      >
        {selected && <span className="size-[12px] rounded-full bg-brand" />}
      </span>
    </button>
  );
}

/** 화면 위쪽 큰 제목 + 설명 */
export function Heading({ title, desc }) {
  return (
    <div className="flex flex-col gap-sm py-sm">
      <h2 className="whitespace-pre-line text-title1 font-bold text-ink">{title}</h2>
      {desc && <p className="text-body text-muted">{desc}</p>}
    </div>
  );
}
