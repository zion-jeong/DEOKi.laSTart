import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { TriangleAlert } from "lucide-react";

import Button from "../../components/ui/Button.jsx";
import Notice from "../../components/ui/Notice.jsx";
import { useDailyReadings } from "../../hooks/useDailyReadings.js";
import { clockText, dailySummary, dayRange, safeDateKey, todayKey } from "./dailyReport.js";
import { CONNECT_PATH, NoReadings } from "./ReportLayout.jsx";
import { formatDay } from "./reportPeriod.js";
import { formatMinutes } from "./timeInRange.js";
import { LIMITS } from "./timeSlots.js";

/*
 * 일일 리포트 (Figma: 일일 리포트_혈당 / 일일 리포트_오늘 일정)
 * 주소: /report/daily/detail?date=2026-12-16
 * 상단바 "‹ 일일 리포트"는 AppLayout이 그려요.
 */
const TABS = [
  { key: "glucose", label: "혈당" },
  { key: "schedule", label: "오늘 일정" },
];

export default function ReportDailyDetailPage({ onSignedOut }) {
  const [params] = useSearchParams();
  const dateKey = safeDateKey(params.get("date"));
  const [tab, setTab] = useState("glucose");

  return (
    <main className="flex flex-col gap-xl px-lg pt-xl pb-2xl">
      <h2 className="text-title1 font-bold text-ink">{formatDay(dayRange(dateKey).start)}</h2>

      <div role="tablist" aria-label="일일 리포트 종류" className="flex rounded-xl bg-fill p-xs">
        {TABS.map((t) => {
          const on = t.key === tab;
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setTab(t.key)}
              className={`h-[48px] flex-1 cursor-pointer rounded-lg text-body transition-colors ${
                on ? "bg-page font-bold text-brand shadow-[0_1px_3px_#0000001a]" : "font-medium text-muted"
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      <div role="tabpanel">
        {tab === "glucose" ? (
          <GlucoseTab dateKey={dateKey} onSignedOut={onSignedOut} />
        ) : (
          <p className="rounded-xl bg-fill px-lg py-3xl text-center text-body text-muted">준비 중인 화면이에요</p>
        )}
      </div>
    </main>
  );
}

function GlucoseTab({ dateKey, onSignedOut }) {
  const navigate = useNavigate();
  const { loading, readings, error, retry } = useDailyReadings(dateKey, onSignedOut);
  const stats = useMemo(() => (readings ? dailySummary(readings) : null), [readings]);

  if (loading) return <p className="py-3xl text-center text-body text-muted">혈당 기록을 불러오는 중이에요</p>;
  if (error) {
    return (
      <div className="flex flex-col gap-md">
        <Notice>{error}</Notice>
        <Button variant="secondary" size="md" onClick={retry}>
          다시 시도
        </Button>
      </div>
    );
  }
  if (!stats) return <NoReadings onConnect={() => navigate(CONNECT_PATH)} />;

  const highWarn = stats.highest.value > LIMITS.high.limit;
  const lowWarn = stats.lowest.value < LIMITS.low.limit;

  return (
    <div className="flex flex-col gap-2xl">
      <section className="flex flex-col gap-xs rounded-xl bg-ok-subtle px-lg py-md">
        <h3 className="text-caption font-medium text-brand">
          {dateKey === todayKey() ? "오늘" : "이날"} 혈당 한 줄 요약
        </h3>
        <p className="text-body text-ink">{stats.summary}</p>
      </section>

      <dl className="flex flex-col gap-md">
        <Row label="평균">
          <span className="text-brand">{stats.average} mg/dL</span>
        </Row>
        <Row label="가장 높음">
          <Extreme point={stats.highest} warn={highWarn} />
        </Row>
        <Row label="가장 낮음">
          <Extreme point={stats.lowest} warn={lowWarn} />
        </Row>
        <Row label="목표 범위 시간">
          {stats.targetPercent}% ({formatMinutes(stats.targetMinutes)})
        </Row>
        <Row label="저 · 고혈당">
          저 {stats.lows}번 · 고 {stats.highs}번
        </Row>
      </dl>
    </div>
  );
}

function Row({ label, children }) {
  return (
    <div className="flex items-center justify-between gap-md">
      <dt className="text-body text-muted">{label}</dt>
      <dd className="text-body font-bold text-ink">{children}</dd>
    </div>
  );
}

/** "196 mg/dL · 14:00" — 목표 범위를 벗어나면 주황 ⚠ */
function Extreme({ point, warn }) {
  return (
    <span className={`flex items-center gap-xs ${warn ? "text-glucose-high" : "text-brand"}`}>
      {warn && <TriangleAlert size={18} aria-label="목표 범위 밖" />}
      {point.value} mg/dL · {clockText(point.at)}
    </span>
  );
}
