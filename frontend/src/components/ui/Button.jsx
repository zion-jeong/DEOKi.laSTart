/*
 * Figma: Button (3:14)
 * primary=연한 노랑(확인) · secondary=갈색 테두리(보조) · solid=진한 노랑(확인했어요)
 * cancel=연한 빨강(취소) · danger=빨강(119 신고 · 탈퇴) · dangerLine=빨간 테두리 · plain=회색 테두리
 * share=밝은 노랑(병원 리포트 만들기 · PDF 저장만)
 * 누르는 순간 조금 진해져요 (상태=누름).
 */
const STYLES = {
  primary: "bg-brand-soft text-brand-dark active:bg-brand-pressed disabled:bg-fill disabled:text-ink-disabled",
  secondary: "border-[1.5px] border-brand-border bg-page text-brand-dark active:bg-brand-subtle disabled:opacity-40",
  solid: "bg-brand text-on-brand active:bg-brand-border disabled:opacity-40",
  cancel: "bg-sos-soft text-sos active:bg-sos-soft-pressed disabled:opacity-40",
  danger: "bg-sos text-white active:bg-sos-pressed disabled:opacity-40",
  dangerLine: "border-[1.5px] border-sos bg-page text-sos active:bg-sos-subtle disabled:opacity-40",
  share: "bg-share text-brand-dark active:bg-share-pressed disabled:opacity-40",
  plain: "border border-line-strong bg-page text-ink active:bg-fill disabled:opacity-40",
};

const SIZES = {
  lg: "min-h-[66px] px-md py-md text-title2",
  md: "min-h-[56px] px-md py-sm text-body",
};

export default function Button({ variant = "primary", size = "lg", className = "", ...props }) {
  return (
    <button
      type="button"
      className={`flex w-full cursor-pointer items-center justify-center gap-sm rounded-xl font-medium transition-colors disabled:cursor-default ${SIZES[size]} ${STYLES[variant]} ${className}`}
      {...props}
    />
  );
}

/** 글자만 있는 작은 버튼 (건너뛰기 · 나중에 하기 등) */
export function TextButton({ className = "", ...props }) {
  return (
    <button
      type="button"
      className={`cursor-pointer rounded-lg px-md py-sm text-body font-medium text-muted active:bg-fill ${className}`}
      {...props}
    />
  );
}
