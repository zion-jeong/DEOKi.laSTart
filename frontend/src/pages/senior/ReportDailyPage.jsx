import { ArrowRight } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";

import { fetchReadingsBetween } from "../../api/glucose.js";
import DayChart from "../../components/charts/DayChart.jsx";
import { DeokiLine, LoadState } from "../../components/ui/States.jsx";
import { useSubject } from "../../hooks/useCare.js";
import { useLoad } from "../../hooks/useLoad.js";
import { dailyPoints, dayRange, safeDateKey, shiftDay, todayKey } from "./dailyReport.js";
import DateBar from "./DateBar.jsx";
import { dayLine } from "./glucoseText.js";
import { NoReadings, ReportPage } from "./ReportLayout.jsx";
import { formatDateKey } from "./sensorUsage.js";
import ValueCard from "./ValueCard.jsx";

const HOURS = [1, 6, 24];
const FRESH_MS = 15 * 60 * 1000;

/*
 * 보고서 · 하루 혈당 변화 (Figma: 하루 혈당 변화 · 점 누름)
 * 측정기 기록이면 1 · 6 · 24시간 폭으로 넘겨 보고, 직접 입력뿐이면 하루를 점으로 보여줘요.
 * 고른 날은 주소의 ?date=2026-12-16 에 둬요.
 */
export default function ReportDailyPage() {
  const { linkId, guardian } = useSubject();
  const [params, setParams] = useSearchParams();
  const date = safeDateKey(params.get("date"));
  const isToday = date === todayKey();
  const load = useCallback(() => {
    const { start, end } = dayRange(date);
    return fetchReadingsBetween(start, end, linkId);
  }, [date, linkId]);
  const state = useLoad(load);
  const goTo = (key) => setParams(key === todayKey() ? {} : { date: key }, { replace: true });

  return (
    <ReportPage
      current="daily"
      sub={
        <DateBar onPrev={() => goTo(shiftDay(date, -1))} onNext={isToday ? null : () => goTo(shiftDay(date, 1))}>
          {formatDateKey(date)}
        </DateBar>
      }
    >
      <LoadState state={state}>
        {(readings) => <Day key={date} readings={readings} date={date} isToday={isToday} guardian={guardian} />}
      </LoadState>
    </ReportPage>
  );
}

function Day({ readings, date, isToday, guardian }) {
  const points = useMemo(() => dailyPoints(readings), [readings]);
  const [opened] = useState(() => Date.now());
  const [hours, setHours] = useState(6);
  const [away, setAway] = useState(false);
  const [backKey, setBackKey] = useState(0);
  if (points.length === 0) return <NoReadings guardian={guardian} />;

  const manual = readings.every((r) => r.reading_source === "manual");
  const values = points.map((p) => p.value);
  const last = points[points.length - 1];
  const fresh = isToday && !manual && opened - new Date(last.at).getTime() < FRESH_MS;

  return (
    <>
      <ValueCard
        title={fresh ? "현재 혈당" : "마지막 기록"}
        value={last.value}
        sub={`${isToday ? "오늘 " : ""}최고 ${Math.max(...values)} · 최저 ${Math.min(...values)}`}
        guardian={guardian}
      />
      <DeokiLine>{dayLine(points)}</DeokiLine>
      {!manual && (
        <div role="group" aria-label="보는 시간 폭" className="flex gap-sm">
          {HOURS.map((h) => (
            <button
              key={h}
              type="button"
              aria-pressed={h === hours}
              onClick={() => setHours(h)}
              className={`min-h-[40px] flex-1 cursor-pointer rounded-full text-body ${
                h === hours ? "bg-brand-soft font-bold text-brand-dark" : "bg-subtle font-medium text-muted active:bg-fill"
              }`}
            >
              {h}시간
            </button>
          ))}
        </div>
      )}
      <DayChart
        points={points}
        mode={manual ? "dots" : "line"}
        hours={hours}
        isToday={fresh}
        guardian={guardian}
        onAway={setAway}
        backKey={backKey}
        label={`${formatDateKey(date)} 하루 혈당 그래프(mg/dL), 목표 범위 70~180. 기록 ${points.length}건.`}
      />
      {away && !manual && (
        <button
          type="button"
          onClick={() => setBackKey(backKey + 1)}
          className="flex min-h-[36px] cursor-pointer items-center gap-xs self-start rounded-full border border-brand-border px-md text-sub font-medium text-brand-dark active:bg-brand-subtle"
        >
          {fresh ? "현재 시각" : "마지막 기록"} <ArrowRight size={16} aria-hidden />
        </button>
      )}
    </>
  );
}
