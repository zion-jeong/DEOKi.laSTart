import SlotBarChart from "../../components/charts/SlotBarChart.jsx";
import ReportLayout from "./ReportLayout.jsx";
import { averageBySlot, slotLabel } from "./timeSlots.js";

/*
 * 보고서 · 평균 혈당 (Figma: 보고서_평균혈당)
 * 위에 기간 전체 평균, 아래에 3시간 칸별 평균. 목표 범위 70·180에 초록 점선.
 */
const Y_TICKS = [0, 50, 100, 150, 200, 250];
const TARGET = [70, 180];

export default function ReportAveragePage({ onSignedOut }) {
  return (
    <ReportLayout
      current="/report/average"
      onSignedOut={onSignedOut}
      compute={averageBySlot}
      render={(stats, days) => <AverageResult stats={stats} days={days} />}
    />
  );
}

function AverageResult({ stats, days }) {
  const summary = stats.slots
    .map((v, i) => `${slotLabel(i)} ${v === null ? "기록 없음" : `${v}`}`)
    .join(", ");

  return (
    <section aria-label={`최근 ${days}일 평균 혈당`} className="flex flex-col gap-lg">
      <p className="flex items-baseline gap-sm">
        <span className="text-caption font-medium text-ink">{days}일 평균</span>
        <span className="text-[28px] leading-[36px] font-bold text-ink">{stats.average}</span>
        <span className="text-caption text-muted">mg/dL</span>
      </p>

      <SlotBarChart
        values={stats.slots}
        max={Y_TICKS[Y_TICKS.length - 1]}
        barClass="bg-brand"
        yTicks={Y_TICKS}
        guides={TARGET}
        height={300}
        label={`시간대별 평균 혈당(mg/dL), 목표 범위 70~180: ${summary}`}
      />

      <p className="flex items-center gap-sm text-caption text-muted">
        <span className="w-[16px] border-t-2 border-dashed border-ok" aria-hidden />
        목표 범위(70~180)
      </p>
    </section>
  );
}
