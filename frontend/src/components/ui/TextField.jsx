import { useId } from "react";
import { CircleX } from "lucide-react";

/*
 * Figma: Input/글자 (37:133)
 * 기본: 회색 테두리 1px · 입력 중(포커스): 갈색 테두리 2px
 * 맞음: 초록 테두리 + 초록 안내 · 틀림: 빨간 테두리 + 빨간 안내
 */
export default function TextField({
  label,
  required = false,
  optional = false, // 이름표 옆에 (선택)
  icon: Icon, // 오른쪽 아이콘 (달력 · 시계)
  hint = null, // { tone: 'ok' | 'error' | 'info', text(없으면 테두리만) }
  clearable = false,
  onClear,
  className = "",
  inputClassName = "",
  readable = false, // 못 누르는 칸이지만 흐리지 않게 (보기만 하는 화면)
  as = "input",
  ...inputProps
}) {
  const id = useId();
  const tone = hint?.tone;
  const border =
    tone === "error"
      ? "border-2 border-sos"
      : tone === "ok"
        ? "border-2 border-ok"
        : "border border-line focus-within:border-2 focus-within:border-brand-border";
  const hintColor = tone === "error" ? "text-sos" : tone === "ok" ? "text-ok-text font-medium" : "text-muted";

  const Field = as;

  return (
    <div className={`flex w-full flex-col gap-sm ${className}`}>
      {label && (
        <label htmlFor={id} className="text-body font-medium text-ink">
          {label}
          {required && <span className="text-sos"> *</span>}
          {optional && <span className="text-muted"> (선택)</span>}
        </label>
      )}
      <div className={`flex min-h-[52px] items-center rounded-xl px-lg ${inputProps.disabled && !readable ? "bg-fill" : "bg-page"} ${border}`}>
        <Field
          id={id}
          className={`min-w-0 flex-1 bg-transparent text-left text-body text-ink outline-none placeholder:text-ink-disabled ${as === "p" ? "py-md" : ""} ${readable ? "" : "disabled:text-ink-disabled"} ${inputClassName}`}
          aria-invalid={tone === "error" || undefined}
          {...inputProps}
        />
        {clearable && inputProps.value && (
          <button type="button" aria-label="지우기" onClick={onClear} className="ml-sm text-ink-disabled">
            <CircleX size={22} fill="currentColor" stroke="white" />
          </button>
        )}
        {Icon && <Icon size={24} className="ml-sm shrink-0 text-muted" aria-hidden />}
      </div>
      {hint?.text && <p className={`text-caption ${hintColor}`}>{hint.text}</p>}
    </div>
  );
}
