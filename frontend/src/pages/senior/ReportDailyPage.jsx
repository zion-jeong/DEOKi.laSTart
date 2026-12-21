import { useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";

import Button from "../../components/ui/Button.jsx";
import DailyLineChart from "../../components/ui/DailyLineChart.jsx";
import Notice from "../../components/ui/Notice.jsx";
import { useDailyReadings } from "../../hooks/useDailyReadings.js";
import { dailyPoints, dayRange, safeDateKey, shiftDay, todayKey } from "./dailyReport.js";
import { CONNECT_PATH, NoReadings, ReportPicker } from "./ReportLayout.jsx";
import { formatDay } from "./reportPeriod.js";

/*
 * 보고서 · 하루 혈당 변화 (Figma: 하루 혈당 변화 / 점 누름)
 * 다른 보고서와 달리 기간 버튼 · 날짜 범위 줄이 없고, 날짜 칩으로 하루씩 옮겨요.
 * 고른 날은 주소의 ?date=2026-12-16 에 둬요 (일일 리포트에서 돌아와도 같은 날이 보이게).
 */
export default function ReportDailyPage({ onSignedOut }) {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const dateKey = safeDateKey(params.get("date"));
  const isToday = dateKey === todayKey();

  const { loading, readings, error, retry } = useDailyReadings(dateKey, onSignedOut);
  const points = useMemo(() => (readings ? dailyPoints(readings) : []), [readings]);
  const empty = !loading && !error && points.length === 0;

  // 처음에는 가장 높은 점을 표시해 둬요 (Figma 그림 1)
  const highestIndex = useMemo(
    () => points.reduce((best, p, i) => (p.value > points[best].value ? i : best), 0),
    [points],
  );

  const goTo = (key) => setParams(key === todayKey() ? {} : { date: key }, { replace: true });

  return (
    <main className="flex flex-col gap-xl px-lg pb-2xl">
      <ReportPicker current="/report/daily" onPick={(to) => navigate(to)} />

      <DayChip
        label={`${formatDay(dayRange(dateKey).start)}${isToday ? " · 오늘" : ""}`}
        onPrev={() => goTo(shiftDay(dateKey, -1))}
        onNext={isToday ? null : () => goTo(shiftDay(dateKey, 1))}
      />

      {loading ? (
        <p className="py-3xl text-center text-body text-muted">혈당 기록을 불러오는 중이에요</p>
      ) : error ? (
        <div className="flex flex-col gap-md">
          <Notice>{error}</Notice>
          <Button variant="secondary" size="md" onClick={retry}>
            다시 시도
          </Button>
        </div>
      ) : empty ? (
        <NoReadings onConnect={() => navigate(CONNECT_PATH)} />
      ) : (
        <>
          <section className="flex flex-col gap-md">
            {/* key: 날짜가 바뀌면 누른 점을 지워요 */}
            <DailyLineChart
              key={dateKey}
              points={points}
              highlight={highestIndex}
              label={`${formatDay(dayRange(dateKey).start)} 하루 혈당 그래프(mg/dL), 목표 범위 70~180. 기록 ${points.length}건.`}
            />
            <p className="flex items-center gap-sm text-caption text-muted">
              <span className="w-[16px] border-t-2 border-dashed border-ok" aria-hidden />
              목표 범위(70~180)
            </p>
          </section>

          <Button onClick={() => navigate(`/report/daily/detail?date=${dateKey}`)}>
            일일 리포트 보기
          </Button>
        </>
      )}
    </main>
  );
}

/** "‹ 12월 16일 (수) · 오늘 ›" — onNext가 null이면 › 비활성 */
function DayChip({ label, onPrev, onNext }) {
  const arrow =
    "flex size-[32px] items-center justify-center rounded-full bg-page shadow-[0_1px_3px_#0000001a] disabled:cursor-default disabled:text-ink-disabled";
  return (
    <div className="flex w-fit items-center gap-sm self-start rounded-full bg-fill p-xs">
      <button type="button" aria-label="전날 보기" onClick={onPrev} className={`${arrow} cursor-pointer text-ink`}>
        <ChevronLeft size={18} aria-hidden />
      </button>
      <span aria-live="polite" className="px-xs text-caption font-bold text-ink">
        {label}
      </span>
      <button
        type="button"
        aria-label="다음 날 보기"
        disabled={!onNext}
        onClick={onNext ?? undefined}
        className={`${arrow} cursor-pointer text-ink`}
      >
        <ChevronRight size={18} aria-hidden />
      </button>
    </div>
  );
}
