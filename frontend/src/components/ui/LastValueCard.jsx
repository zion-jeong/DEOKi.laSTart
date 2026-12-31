import { clockText } from "../../pages/senior/dailyReport.js";
import { levelOf, SOLID, TEXT } from "../../pages/senior/glucoseText.js";
import { spokenClock } from "../charts/format.js";
import { StatusMark } from "./Status.jsx";

/* 색을 채운 마지막 혈당 카드 (Figma: 혈당 기록 · 홈에서 측정기 없이 직접 입력). children은 카드 아래쪽 버튼 */
export default function LastValueCard({ title, reading, children }) {
  const { status, label } = levelOf(reading.value_mg_dl);
  const sub = [
    spokenClock(clockText(reading.measured_at)),
    reading.moment,
    reading.reading_source === "manual" ? "직접 입력" : "혈당측정기",
  ];
  return (
    <section className={`flex flex-col gap-xs rounded-2xl p-xl text-white ${SOLID[status]}`}>
      <h2 className="text-title2 font-bold">{title}</h2>
      <div className="flex flex-wrap items-center justify-between gap-x-md gap-y-xs">
        <p className="flex items-baseline gap-sm">
          <span className="text-[3.25rem] leading-[3.75rem] font-bold">{reading.value_mg_dl}</span>
          <span className="text-title1">mg/dL</span>
        </p>
        <span className={`flex items-center gap-xs rounded-full bg-page px-md py-xs text-title2 font-bold ${TEXT[status]}`}>
          <StatusMark status={status} size={11} />
          {label}
        </span>
      </div>
      <p className="text-title2">{sub.filter(Boolean).join(" · ")}</p>
      {children}
    </section>
  );
}
