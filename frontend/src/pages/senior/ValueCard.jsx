import { levelOf, levelText, SOFT, TEXT } from "./glucoseText.js";

/* 옅은 바탕 큰 숫자 카드 (Figma: 7일 평균 · 현재 혈당 · 마지막 기록) */
export default function ValueCard({ title, value, sub, guardian = false }) {
  const { status } = levelOf(value);
  return (
    <section className={`flex items-center justify-between gap-md rounded-lg px-md py-md ${SOFT[status]}`}>
      <div className="flex min-w-0 flex-col">
        <h2 className="text-sub text-muted">{title}</h2>
        <p className="flex items-baseline gap-xs">
          <span className="text-display font-bold text-ink">{value}</span>
          <span className="text-body text-muted">mg/dL</span>
        </p>
        {sub && <p className="text-sub text-muted">{sub}</p>}
      </div>
      <p className={`shrink-0 px-sm font-bold ${guardian ? "text-body" : "text-title1"} ${TEXT[status]}`}>
        {levelText(value, guardian)}
      </p>
    </section>
  );
}
