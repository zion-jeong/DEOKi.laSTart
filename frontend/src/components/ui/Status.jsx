/*
 * 혈당 상태 표시 (Figma A′). 색만으로 알리지 않게 모양과 글을 함께 써요.
 * ok 정상 = 초록 원 / warn 주의 = 주황 세모 / danger 위험 = 빨강 마름모
 */
const NAME = { ok: "정상", warn: "주의", danger: "위험" };
const FILL = { ok: "fill-ok-text", warn: "fill-warn", danger: "fill-sos" };
const ON_SOLID = { ok: "bg-page text-ok-text", warn: "bg-page text-warn-text", danger: "bg-page text-sos" };
const CHIP = { ok: "bg-ok-soft text-ok-deep", warn: "bg-warn-soft text-warn-text", danger: "bg-sos-soft text-sos-pressed" };

export function StatusMark({ status, size = 10 }) {
  if (!FILL[status]) return null;
  return (
    <svg width={size} height={size} viewBox="0 0 10 10" className={`shrink-0 ${FILL[status]}`} aria-hidden>
      {status === "ok" && <circle cx="5" cy="5" r="5" />}
      {status === "warn" && <path d="M5 .8 10 9.4H0Z" />}
      {status === "danger" && <path d="M5 0 10 5 5 10 0 5Z" />}
    </svg>
  );
}

/** 모양 + 글 알약. children을 주면 "정상 · 주의 · 위험" 대신 그 글이 나와요. onSolid면 진하게 채운 카드 위에 흰 알약으로 */
export function StatusChip({ status, onSolid = false, children }) {
  if (!NAME[status]) return null;
  return (
    <span className={`flex shrink-0 items-center gap-xs rounded-full py-[3px] pr-[10px] pl-sm text-mini font-bold ${(onSolid ? ON_SOLID : CHIP)[status]}`}>
      <StatusMark status={status} size={9} />
      {children ?? NAME[status]}
    </span>
  );
}
