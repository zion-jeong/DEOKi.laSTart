import { DeokiLine } from "../../components/ui/States.jsx";
import { targetLine } from "./glucoseText.js";
import ReportLayout from "./ReportLayout.jsx";
import { formatMinutes, RANGES, timeInRange } from "./timeInRange.js";

/* 보고서 · 목표 혈당 시간 (Figma: 보고서_목표혈당시간) */

// 막대 색 (index.css 토큰)
const BAR_COLOR = {
  veryHigh: "bg-glucose-very-high",
  high: "bg-glucose-high",
  target: "bg-ok",
  low: "bg-glucose-low",
  veryLow: "bg-sos",
};

export default function ReportTargetPage() {
  return <ReportLayout current="target" compute={timeInRange} render={(stats, { days }) => <Result stats={stats} days={days} />} />;
}

/** 큰 숫자 + 막대 5줄 */
function Result({ stats, days }) {
  return (
    <section aria-label={`최근 ${days}일 목표 혈당 시간`} className="flex flex-col gap-lg">
      <DeokiLine>{targetLine(stats)}</DeokiLine>
      <p className="flex items-baseline gap-sm pt-md">
        <span className="text-[2.75rem] leading-[3.25rem] font-bold text-ink">{stats.percents.target}%</span>
        <span className="text-body text-muted">하루 약 {formatMinutes(stats.targetMinutesPerDay)}</span>
      </p>
      <ul className="flex flex-col gap-2xl">
        {RANGES.map((r) => {
          const pct = stats.percents[r.key];
          return (
            <li key={r.key} className="grid grid-cols-[76px_1fr_44px] items-center gap-x-md">
              <span className="flex flex-col">
                <span className="text-sub font-medium text-ink">{r.label}</span>
                <span className="text-caption text-muted">{r.range}</span>
              </span>
              <span className="h-[24px]" aria-hidden>
                {pct > 0 && (
                  <span className={`block h-full min-w-[4px] rounded-r-sm ${BAR_COLOR[r.key]}`} style={{ width: `${pct}%` }} />
                )}
              </span>
              <span className="text-right text-body font-bold text-ink">{pct}%</span>
            </li>
          );
        })}
      </ul>
      {/* 아래 눈금 0% · 50% · 100% (막대 칸에 맞춤) */}
      <div className="grid grid-cols-[76px_1fr_44px] gap-x-md" aria-hidden>
        <span />
        <span className="relative h-[18px] text-[12px] text-muted">
          <span className="absolute left-0">0%</span>
          <span className="absolute left-1/2 -translate-x-1/2">50%</span>
          <span className="absolute right-0">100%</span>
        </span>
      </div>
    </section>
  );
}
