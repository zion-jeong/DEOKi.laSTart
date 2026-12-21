import SlotBarChart from "../../components/charts/SlotBarChart.jsx";
import ReportLayout from "./ReportLayout.jsx";
import { countHighs, countLows, LIMITS, slotLabel } from "./timeSlots.js";

/*
 * 보고서 · 저혈당 횟수 / 고혈당 횟수 (Figma: 보고서_저혈당횟수 · 고혈당횟수)
 * 기준을 넘었다가 돌아올 때까지를 1회로, 처음 넘은 시각의 3시간 칸에 세요.
 */
const KINDS = {
  low: {
    path: "/report/low",
    name: "저혈당",
    compute: countLows,
    bar: "bg-glucose-high", // 주황
    dot: "bg-glucose-high",
  },
  high: {
    path: "/report/high",
    name: "고혈당",
    compute: countHighs,
    bar: "bg-glucose-very-high", // 빨강
    dot: "bg-glucose-very-high",
  },
};

export default function ReportCountPage({ kind, onSignedOut }) {
  const k = KINDS[kind];
  return (
    <ReportLayout
      current={k.path}
      onSignedOut={onSignedOut}
      compute={k.compute}
      render={(stats, days) => <CountResult k={k} kind={kind} stats={stats} days={days} />}
    />
  );
}

function CountResult({ k, kind, stats, days }) {
  const criterion = `${k.name} 기준 ${LIMITS[kind].text}`;
  const summary = stats.slots.map((n, i) => `${slotLabel(i)} ${n}회`).join(", ");

  return (
    <section aria-label={`최근 ${days}일 ${k.name} 횟수`} className="flex flex-col gap-lg">
      <p className="flex items-center gap-sm self-end rounded-lg border border-line bg-page px-md py-sm text-caption font-bold text-ink shadow-[0_1px_4px_#0000000f]">
        <span className={`size-[8px] rounded-full ${k.dot}`} aria-hidden />
        {criterion}
      </p>

      <SlotBarChart
        values={stats.slots}
        max={Math.max(...stats.slots, 1)}
        barClass={k.bar}
        showValues
        height={300}
        label={`시간대별 ${k.name} 횟수, 모두 ${stats.total}회: ${summary}`}
      />

      {stats.total === 0 && (
        <p className="text-center text-caption text-muted">
          이 기간에는 {LIMITS[kind].text}인 기록이 없어요
        </p>
      )}
    </section>
  );
}
