/*
 * Figma: Button (3:14)
 * primary=연한 파랑(확인) · secondary=파란 테두리(보조) · cancel=연한 빨강(취소) · danger=빨강(119 신고 등)
 * 누르는 순간 조금 진해져요 (상태=누름).
 */
const STYLES = {
  primary: "bg-brand-soft text-brand active:bg-[#bfdbfe]",
  secondary: "border border-brand bg-page text-brand active:bg-brand-subtle",
  cancel: "bg-sos-soft text-sos active:bg-[#fecaca]",
  danger: "bg-sos text-white active:bg-[#b91c1c]",
};

const SIZES = {
  lg: "px-3xl py-xl text-title2",
  md: "px-xl py-md text-body",
};

export default function Button({ variant = "primary", size = "lg", className = "", ...props }) {
  return (
    <button
      type="button"
      className={`flex w-full cursor-pointer items-center justify-center rounded-xl font-medium transition-colors disabled:cursor-default disabled:opacity-40 ${SIZES[size]} ${STYLES[variant]} ${className}`}
      {...props}
    />
  );
}

/** 글자만 있는 작은 버튼 (건너뛰기 · 나중에 하기 등) */
export function TextButton({ className = "", ...props }) {
  return (
    <button
      type="button"
      className={`cursor-pointer rounded-lg px-xs py-xs text-caption font-medium text-muted active:bg-fill ${className}`}
      {...props}
    />
  );
}
