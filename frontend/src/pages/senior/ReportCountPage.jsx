import SlotBarChart from "../../components/charts/SlotBarChart.jsx";
import { DeokiLine } from "../../components/ui/States.jsx";
import { countLine } from "./glucoseText.js";
import ReportLayout from "./ReportLayout.jsx";
import { countHighs, countLows, LIMITS, slotLabel } from "./timeSlots.js";

/*
 * 보고서 · 저혈당 횟수 / 고혈당 횟수 (Figma: 보고서_저혈당횟수 · 고혈당횟수)
 * 기준을 넘었다가 돌아올 때까지를 1회로, 처음 넘은 시각의 3시간 칸에 세요.
 */
const KINDS = {
  low: { name: "저혈당", compute: countLows, color: "bg-glucose-high" }, // 주황
  high: { name: "고혈당", compute: countHighs, color: "bg-glucose-very-high" }, // 빨강
};

export default function ReportCountPage({ kind }) {
  return (
    <ReportLayout
      current={kind}
      compute={KINDS[kind].compute}
      render={(stats, { days }) => <CountResult kind={kind} stats={stats} days={days} />}
    />
  );
}

function CountResult({ kind, stats, days }) {
  const { name, color } = KINDS[kind];
  const summary = stats.slots.map((n, i) => `${slotLabel(i)} ${n}회`).join(", ");
  return (
    <section aria-label={`최근 ${days}일 ${name} 횟수`} className="flex flex-col gap-lg">
      <DeokiLine>{countLine(stats, name)}</DeokiLine>
      <p className="mt-md flex items-center gap-sm self-end rounded-lg border border-line bg-page px-md py-sm text-caption font-bold text-ink shadow-[0_1px_4px_#0000000f]">
        <span className={`size-[8px] rounded-full ${color}`} aria-hidden />
        {name} 기준 {LIMITS[kind].text}
      </p>
      <SlotBarChart
        values={stats.slots}
        max={Math.max(...stats.slots, 4)}
        barClass={color}
        showValues
        height={330}
        label={`시간대별 ${name} 횟수, 모두 ${stats.total}회: ${summary}`}
      />
    </section>
  );
}
