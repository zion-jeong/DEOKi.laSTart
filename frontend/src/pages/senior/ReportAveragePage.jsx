import SlotBarChart from "../../components/charts/SlotBarChart.jsx";
import { DeokiLine } from "../../components/ui/States.jsx";
import { averageLine } from "./glucoseText.js";
import ReportLayout from "./ReportLayout.jsx";
import { averageBySlot, slotLabel } from "./timeSlots.js";
import ValueCard from "./ValueCard.jsx";

/* 보고서 · 평균 혈당 (Figma: 보고서_평균혈당). 위에 기간 전체 평균, 아래에 3시간 칸별 평균 */
const Y_TICKS = [0, 50, 100, 150, 200, 250];

export default function ReportAveragePage() {
  return (
    <ReportLayout
      current="average"
      compute={averageBySlot}
      render={(stats, { days, guardian }) => <AverageResult stats={stats} days={days} guardian={guardian} />}
    />
  );
}

function AverageResult({ stats, days, guardian }) {
  const summary = stats.slots.map((v, i) => `${slotLabel(i)} ${v ?? "기록 없음"}`).join(", ");
  return (
    <section aria-label={`최근 ${days}일 평균 혈당`} className="flex flex-col gap-md">
      <ValueCard title={`${days}일 평균`} value={stats.average} guardian={guardian} />
      <DeokiLine>{averageLine(stats)}</DeokiLine>
      <SlotBarChart
        values={stats.slots}
        max={250}
        barClass="bg-data"
        yTicks={Y_TICKS}
        bands
        height={360}
        label={`시간대별 평균 혈당(mg/dL), 목표 범위 70~180: ${summary}`}
      />
    </section>
  );
}
