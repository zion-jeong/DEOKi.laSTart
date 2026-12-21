import ReportLayout from "./ReportLayout.jsx";
import { formatMinutes, RANGES, timeInRange } from "./timeInRange.js";

/*
 * 보고서 · 목표 혈당 시간 (Figma: 보고서_목표혈당시간 / 기록없음)
 * 종류 고르기 · 날짜 범위 · 기간 버튼 · 빈 화면은 ReportLayout이 그려요.
 */

// 막대 색 (index.css 토큰)
const BAR_COLOR = {
  veryHigh: "bg-glucose-very-high",
  high: "bg-glucose-high",
  target: "bg-ok",
  low: "bg-glucose-low",
  veryLow: "bg-sos",
};

export default function ReportTargetPage({ onSignedOut }) {
  return (
    <ReportLayout
      current="/report/target"
      onSignedOut={onSignedOut}
      compute={timeInRange}
      render={(stats, days) => <Result stats={stats} days={days} />}
    />
  );
}

/** 큰 숫자 + 막대 5줄 */
function Result({ stats, days }) {
  const target = stats.percents.target;
  return (
    <section aria-label={`최근 ${days}일 목표 혈당 시간`} className="flex flex-col gap-lg">
      <p className="flex items-baseline gap-sm">
        <span className="text-[44px] leading-[52px] font-bold text-ink">{target}%</span>
        <span className="text-caption font-medium text-muted">하루 약 {formatMinutes(stats.targetMinutesPerDay)}</span>
      </p>

      <ul className="flex flex-col gap-[40px]">
        {RANGES.map((r) => {
          const pct = stats.percents[r.key];
          return (
            <li key={r.key} className="grid grid-cols-[88px_1fr_56px] items-center gap-x-md">
              <span className="flex flex-col">
                <span className="text-caption font-medium text-ink">{r.label}</span>
                <span className="text-caption text-muted">{r.range}</span>
              </span>
              <span className="h-[24px]" aria-hidden>
                {pct > 0 && (
                  <span
                    className={`block h-full min-w-[4px] rounded-r-sm ${BAR_COLOR[r.key]}`}
                    style={{ width: `${pct}%` }}
                  />
                )}
              </span>
              <span className="text-right text-caption font-bold text-ink">{pct}%</span>
            </li>
          );
        })}
      </ul>

      {/* 아래 눈금 0% · 50% · 100% (막대 칸에 맞춤) */}
      <div className="grid grid-cols-[88px_1fr_56px] gap-x-md" aria-hidden>
        <span />
        <span className="relative h-[18px] text-caption text-muted">
          <span className="absolute left-0">0%</span>
          <span className="absolute left-1/2 -translate-x-1/2">50%</span>
          <span className="absolute left-full -translate-x-1/2">100%</span>
        </span>
      </div>
    </section>
  );
}
