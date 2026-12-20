/*
 * 화면 한 장의 기본 틀: 위 내용(스크롤) + 아래 고정 버튼 영역
 * Figma: "내용" (px 24, gap 16) / "아래 버튼" (pt 12, pb 34 안전영역)
 */
export function Screen({ children, className = "" }) {
  return <div className={`flex min-h-dvh flex-col bg-page ${className}`}>{children}</div>;
}

export function Content({ children, className = "", gap = "gap-lg" }) {
  return <main className={`flex flex-1 flex-col ${gap} px-2xl pt-sm pb-lg ${className}`}>{children}</main>;
}

export function BottomActions({ children, className = "" }) {
  return (
    <div className={`sticky bottom-0 flex flex-col items-center gap-md bg-page px-2xl pt-md pb-safe ${className}`}>
      {children}
    </div>
  );
}
