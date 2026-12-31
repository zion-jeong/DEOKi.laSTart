import { Check, Volume1, Volume2 } from "lucide-react";
import { useId } from "react";

/*
 * Figma: Segmented/둘 중 고르기 (49:156)
 * 고른 쪽은 흰 바탕 + 굵은 글씨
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
            className={`flex-1 cursor-pointer rounded-xl py-md text-body transition-colors ${
              on ? "bg-page font-bold text-brand-dark shadow-[0_1px_4px_#00000014]" : "font-medium text-muted"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** 납작한 고르기 줄 (Figma: 기간 7 · 14 · 30 · 90일). options: { value, label } */
export function Segments({ label, options, value, onChange, small = false }) {
  return (
    <div role="group" aria-label={label} className={`flex gap-[3px] rounded-xl bg-bar p-[3px] ${small ? "" : "w-full"}`}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(o.value)}
            className={`min-h-[40px] cursor-pointer rounded-[9px] text-sub ${small ? "px-lg" : "flex-1"} ${
              on ? "bg-page font-bold text-brand-dark" : "font-medium text-muted"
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
            className={`-mb-px flex-1 cursor-pointer border-b-2 py-md text-body ${
              on ? "border-brand-border font-bold text-brand-dark" : "border-transparent font-medium text-muted"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/* Figma: Checkbox (48:145). 28px 상자, 켜면 연한 노랑 바탕 + 진한 체크 */
export function Checkbox({ checked, onChange, children, className = "py-md" }) {
  return (
    <label className={`flex min-w-0 cursor-pointer items-center gap-md pr-xs ${className}`}>
      <input type="checkbox" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span
        className={`flex size-[28px] shrink-0 items-center justify-center rounded-lg peer-focus-visible:ring-2 peer-focus-visible:ring-brand-border ${
          checked ? "bg-brand-soft text-brand-dark" : "border-2 border-ink-disabled bg-page"
        }`}
      >
        {checked && <Check size={18} strokeWidth={3} />}
      </span>
      <span className="min-w-0 text-body font-medium text-ink">{children}</span>
    </label>
  );
}

/** 동그란 고르기 표시 */
export function RadioMark({ on }) {
  return (
    <span
      aria-hidden
      className={`flex size-[24px] shrink-0 items-center justify-center rounded-full ${
        on ? "bg-brand-border" : "border-2 border-ink-disabled bg-page"
      }`}
    >
      {on && <span className="size-[9px] rounded-full bg-white" />}
    </span>
  );
}

/* Figma: Steps/회원가입. "1 / 2 역할 고르기" + 막대 */
/** 몇 단계 중 어디인지. 마지막 단계면 알려 줘요 */
export function Steps({ current, total, label }) {
  return (
    <div className="flex w-full flex-col gap-sm">
      <p className="flex gap-sm text-caption">
        <span className="font-bold text-brand-dark">
          {current} / {total}
        </span>
        <span className="font-medium text-muted">{label}</span>
        {current === total && <span className="font-medium text-brand-dark">· 마지막 단계예요</span>}
      </p>
      <div className="flex w-full gap-sm" aria-hidden>
        {Array.from({ length: total }, (_, i) => (
          <div key={i} className={`h-[6px] flex-1 rounded-full ${i < current ? "bg-brand" : "bg-line"}`} />
        ))}
      </div>
    </div>
  );
}

/* Figma: Card/역할 고르기 (48:169) */
export function RoleCard({ title, desc, selected, onSelect }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={`flex w-full cursor-pointer items-center gap-lg rounded-2xl border-2 p-lg text-left transition-colors ${
        selected ? "border-brand-border bg-brand-soft" : "border-line bg-page"
      }`}
    >
      <span className="flex min-w-0 flex-1 flex-col gap-xs">
        <span className="text-title2 font-bold text-ink">{title}</span>
        <span className="text-caption text-muted">{desc}</span>
      </span>
      <RadioMark on={selected} />
    </button>
  );
}

/** 화면 위쪽 큰 제목 + 설명 */
export function Heading({ title, desc }) {
  return (
    <div className="flex flex-col gap-sm py-sm">
      <h2 className="text-title1 font-bold whitespace-pre-line text-ink">{title}</h2>
      {desc && <p className="text-body text-muted">{desc}</p>}
    </div>
  );
}

/** 칩 여러 개 중 하나 고르기. 넘치면 옆으로 넘겨요. options: { value, label } */
export function Chips({ label, options, value, onChange, wrap = false }) {
  return (
    <div
      role="group"
      aria-label={label}
      className={`flex gap-sm ${wrap ? "flex-wrap" : "no-scrollbar -mx-lg overflow-x-auto px-lg"}`}
    >
      {options.map((o) => (
        <Chip key={o.value} on={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}
        </Chip>
      ))}
    </div>
  );
}

export function Chip({ on, className = "", ...props }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      className={`min-h-[40px] shrink-0 cursor-pointer rounded-full px-lg text-body whitespace-nowrap transition-colors disabled:cursor-default disabled:opacity-50 ${
        on ? "bg-brand-soft font-bold text-brand-dark" : "bg-fill font-medium text-muted active:bg-line"
      } ${className}`}
      {...props}
    />
  );
}

/** 두 칸씩 놓는 큰 고르기 버튼 (일정 항목 · 측정 시점 · 관계). 홀수면 마지막 버튼이 한 줄을 다 써요 */
export function OptionGrid({ label, options, value, onChange }) {
  return (
    <div role="radiogroup" aria-label={label} className="grid grid-cols-2 gap-[10px]">
      {options.map((o, i) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={`flex min-h-[56px] min-w-0 cursor-pointer items-center justify-center gap-sm rounded-xl px-sm py-sm text-option ${
              on ? "border-2 border-brand bg-brand-soft font-bold text-brand-dark" : "border border-card-line bg-page font-medium text-ink active:bg-fill"
            } ${i === options.length - 1 && i % 2 === 0 ? "col-span-2" : ""}`}
          >
            {on && <Check size={20} className="shrink-0" aria-hidden />}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/* Figma: Toggle. 켜면 진한 노랑. plain은 카드 안에 넣는 줄 없는 모양 (설정) */
export function Toggle({ label, desc, checked, onChange, disabled = false, plain = false }) {
  const id = useId();
  return (
    <div className={`flex items-center gap-lg ${plain ? "min-h-[48px]" : "min-h-[79px] border-b border-line px-xs py-md"} ${disabled ? "opacity-40" : ""}`}>
      <span className="flex min-w-0 flex-1 flex-col gap-xs">
        <span id={id} className="text-body font-medium text-ink">
          {label}
        </span>
        {desc && <span className="text-caption text-muted">{desc}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={id}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative h-[32px] w-[52px] shrink-0 cursor-pointer rounded-full transition-colors disabled:cursor-default ${
          checked ? "bg-brand" : "bg-line-strong"
        }`}
      >
        <span
          className={`absolute top-[3px] left-[3px] size-[26px] rounded-full bg-white shadow-[0_1px_3px_#00000033] transition-transform ${
            checked ? "translate-x-[20px]" : ""
          }`}
        />
      </button>
    </div>
  );
}

/**
 * 막대를 끌어 고르기 (밝기 · 글씨 크기 · 소리).
 * plain은 양옆 그림과 칸 이름 없이 막대만 (보호자 설정).
 * steps를 주면 그 이름만큼 칸이 생기고 고른 이름이 손잡이 아래 보여요. 없으면 0~100.
 */
export function Slider({ label, value, onChange, steps, before, after, disabled = false, plain = false }) {
  const max = steps ? steps.length - 1 : 100;
  const pct = (value / max) * 100;
  // 손잡이(28px)가 양 끝에서 안쪽으로 들어오는 만큼 눈금 위치도 맞춰요
  const at = (p) => `calc(14px + (100% - 28px) * ${p / 100})`;
  return (
    <div className={`flex items-center gap-lg ${disabled ? "opacity-40" : ""}`}>
      {!plain && <span className="flex w-[24px] shrink-0 justify-center text-ink">{before}</span>}
      <div className={`relative h-[28px] min-w-0 flex-1 ${steps && !plain ? "mb-[22px]" : ""}`}>
        <span className="absolute inset-x-[14px] top-[12px] h-[4px] rounded-full bg-line" />
        <span
          className="absolute top-[12px] left-[14px] h-[4px] rounded-full bg-brand"
          style={{ width: `calc((100% - 28px) * ${pct / 100})` }}
        />
        {steps?.map((name, i) => (
          <span
            key={name}
            className={`absolute top-[10px] size-[8px] -translate-x-1/2 rounded-full ${i <= value ? "bg-brand" : "bg-ink-disabled"}`}
            style={{ left: at((i / max) * 100) }}
          />
        ))}
        <span
          className="pointer-events-none absolute top-0 size-[28px] -translate-x-1/2 rounded-full border-[3px] border-brand-border bg-page shadow-[0_1px_4px_#00000026]"
          style={{ left: at(pct) }}
        />
        {steps && !plain && (
          <span
            className="absolute top-[32px] -translate-x-1/2 text-caption font-medium whitespace-nowrap text-brand-dark"
            style={{ left: at(pct) }}
          >
            {steps[value]}
          </span>
        )}
        <input
          type="range"
          aria-label={label}
          aria-valuetext={steps?.[value]}
          min={0}
          max={max}
          step={1}
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(Number(e.target.value))}
          className="absolute inset-0 w-full cursor-pointer opacity-0 disabled:cursor-default"
        />
      </div>
      {!plain && <span className="flex w-[24px] shrink-0 justify-center text-ink">{after}</span>}
    </div>
  );
}

export function VolumeSlider(props) {
  return <Slider before={<Volume1 size={22} />} after={<Volume2 size={22} />} {...props} />;
}

/** 숫자 코드 입력칸. 칸은 보여주기만 하고, 실제 입력은 위에 겹친 투명 칸 하나가 받아요 */
export function CodeInput({ label, length, value, onChange, hint, autoFocus = false, center = false }) {
  const id = useId();
  const small = length > 6;
  return (
    <div className="flex flex-col gap-sm">
      <label htmlFor={id} className={center ? "sr-only" : "text-body font-medium text-ink"}>
        {label}
      </label>
      <div className={`group relative flex gap-xs ${center ? "justify-center" : ""}`}>
        {Array.from({ length }, (_, i) => (
          <span
            key={i}
            aria-hidden
            className={`flex min-w-0 flex-1 items-center justify-center rounded-lg border font-bold text-ink ${
              small ? "h-[48px] text-title2" : "h-[60px] max-w-[52px] text-large"
            } ${
              i === value.length
                ? "border-line-strong group-focus-within:border-2 group-focus-within:border-brand-border"
                : value[i]
                  ? "border-ink-disabled"
                  : "border-line"
            }`}
          >
            {value[i]}
          </span>
        ))}
        <input
          id={id}
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus={autoFocus}
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, length))}
          className="absolute inset-0 w-full cursor-text bg-transparent text-transparent caret-transparent outline-none"
        />
      </div>
      {hint && <p className={`${center ? "text-center text-body" : "text-caption"} ${hint.tone === "error" ? "text-sos" : "text-muted"}`}>{hint.text}</p>}
    </div>
  );
}

/** 주보호자 · 일반 표시 */
export function LevelBadge({ level }) {
  return level === "primary" ? (
    <span className="flex shrink-0 items-center gap-xs rounded-full bg-brand px-md py-xs text-caption font-bold text-on-brand">
      주보호자
    </span>
  ) : (
    <span className="shrink-0 rounded-full bg-subtle px-md py-xs text-caption font-bold text-muted">일반</span>
  );
}
