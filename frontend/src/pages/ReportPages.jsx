import { ArrowRight, ChevronDown } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";

import { fetchReadingsBetween } from "../api/glucose.js";
import { fetchSchedules, kindOf } from "../api/schedules.js";
import DayChart from "../components/charts/DayChart.jsx";
import { spokenClock } from "../components/charts/format.js";
import WeekdayBars from "../components/charts/WeekdayBars.jsx";
import { DeokiFace } from "../components/ui/Art.jsx";
import { ChatBubble } from "../components/ui/Chatbot.jsx";
import { Segments } from "../components/ui/controls.jsx";
import { Card } from "../components/ui/list.jsx";
import { Page } from "../components/ui/Screen.jsx";
import { SensorButton } from "../components/ui/SensorConnect.jsx";
import { InfoLine, LoadState } from "../components/ui/States.jsx";
import { StatusChip, StatusMark } from "../components/ui/Status.jsx";
import { useSubject } from "../hooks/useCare.js";
import { useDisplay } from "../hooks/useDisplay.js";
import { useLoad } from "../hooks/useLoad.js";
import { SensorUsage } from "./SensorUsagePage.jsx";
import { clockText, dailyPoints, dateKeyOf, dayRange, safeDateKey, shiftDay, todayKey } from "./senior/dailyReport.js";
import { averageLine, countLine, dayLine, SOLID, targetLine } from "./senior/glucoseText.js";
import DateBar from "./senior/DateBar.jsx";
import { NoReadings, ReportPicker } from "./senior/ReportLayout.jsx";
import { daysBetween, formatDateKey } from "./senior/sensorUsage.js";
import { timeInRange } from "./senior/timeInRange.js";
import { averageBySlot, countEpisodes } from "./senior/timeSlots.js";
import { averageByWeekday, episodesOf, targetByWeekday, WEEKDAYS } from "./caregiver/careReport.js";
import { careLevelOf, countStatus, targetStatus } from "./caregiver/level.js";
import { PersonButton } from "./caregiver/PersonSheet.jsx";
import RangeCalendar from "./caregiver/RangeCalendar.jsx";

/*
 * 보고서 6개 (Figma 01 · 02 A′ · 보고서). 사용자와 보호자가 같은 화면을 써요.
 * 다른 점: 상단바 왼쪽(측정기 / 사람 바꾸기), 시각 모양(오후 1시 / 13:00), 덕이 한마디(맨 아래 카드 / 덕이 위 말풍선)
 * 상단바 · 날짜 줄 · 기간 고르기는 화면을 내려도 위에 붙어 있어요.
 */
const PERIODS = [7, 14, 30, 90].map((d) => ({ value: d, label: `${d}일` }));
const COMPARE_MAX = 30; // 이보다 긴 기간은 지난 기간까지 받으면 너무 오래 걸려서 견주지 않아요

function Shell({ current, bar, children }) {
  const { guardian } = useSubject();
  return (
    <Page
      title={<ReportPicker current={current} />}
      left={guardian ? <PersonButton /> : <SensorButton />}
      tab={guardian ? "guardian" : "senior"}
      gap="gap-md"
      className="pt-md!"
      sub={bar && <div className="sticky top-[56px] z-10 bg-page">{bar}</div>}
    >
      {children}
    </Page>
  );
}

/** 시각 쓰는 모양: 사용자 "오후 12시 30분" · 보호자 "12:30" */
function useClock() {
  const { guardian } = useSubject();
  return guardian ? clockText : spokenText;
}
const spokenText = (at) => spokenClock(clockText(at));

const BAR = "relative flex min-h-[56px] items-center border-b border-line-strong bg-subtle px-md";

/** compute(readings) → 화면에 쓸 값 | null(기록 없음) / render(stats, { days, before, past, note, manual }) before는 바로 앞 같은 길이 기간의 값, past는 그 기간 이름,
    note는 직접 입력만 있을 때의 안내. needsSensor면 직접 입력만으로는 보여줄 수 없는 보고서예요 */
function PeriodReport({ current, compute, render, needsSensor }) {
  const { linkId } = useSubject();
  const [{ from, to }, setPeriod] = useState(() => lastDays(7));
  const [open, setOpen] = useState(false);
  const days = daysBetween(from, to) + 1;
  const fetchKeys = useCallback(
    (a, b) => fetchReadingsBetween(dayRange(a).start, new Date(Math.min(dayRange(b).end.getTime(), Date.now())), linkId),
    [linkId],
  );
  const state = useLoad(useCallback(() => fetchKeys(from, to), [fetchKeys, from, to]));
  const past = useLoad(
    useCallback(async () => (days > COMPARE_MAX ? [] : fetchKeys(shiftDay(from, -days), shiftDay(from, -1))), [fetchKeys, from, days]),
  );
  const stats = useMemo(() => (state.data ? compute(state.data) : null), [state.data, compute]);
  const before = useMemo(() => (past.data && !past.loading ? compute(past.data) : null), [past.data, past.loading, compute]);
  const manual = useMemo(
    () => (state.data?.length && state.data.every((r) => r.reading_source === "manual") ? state.data.length : 0),
    [state.data],
  );

  return (
    <Shell
      current={current}
      bar={
        <>
          <div className={BAR}>
            <button
              type="button"
              aria-expanded={open}
              onClick={() => setOpen(!open)}
              className="flex min-h-[48px] flex-1 cursor-pointer items-center justify-center gap-xs text-body font-medium text-ink"
            >
              {formatDateKey(from)} ~ {formatDateKey(to)}
              <ChevronDown size={20} className={open ? "rotate-180" : ""} aria-label="날짜 고르기" />
            </button>
            {open && (
              <RangeCalendar
                from={from}
                to={to}
                onClose={() => setOpen(false)}
                onPick={(a, b) => {
                  setPeriod({ from: a, to: b });
                  setOpen(false);
                }}
              />
            )}
          </div>
          <div className="relative -z-20 px-lg pt-md pb-xs">
            <Segments label="기간" options={PERIODS} value={to === todayKey() ? days : null} onChange={(d) => setPeriod(lastDays(d))} />
          </div>
        </>
      }
    >
      <LoadState state={state}>
        {() =>
          stats === null || (needsSensor && manual > 0) ? (
            <NoReadings note={needsSensor} />
          ) : (
            render(stats, {
              days,
              before,
              past: days === 7 && to === todayKey() ? "지난주" : `그 전 ${days}일`,
              manual,
              note: manual > 0 && <InfoLine>직접 입력한 기록 기준 · 측정기 연결 시 더 정확</InfoLine>,
            })
          )
        }
      </LoadState>
    </Shell>
  );
}

const lastDays = (n) => ({ from: shiftDay(todayKey(), 1 - n), to: todayKey() });

const TONE = {
  ok: "border-tone-ok bg-ok-soft",
  warn: "border-tone-warn bg-warn-soft",
  danger: "border-tone-danger bg-sos-soft",
};

/**
 * 큰 숫자 카드. 보호자는 옅은 바탕에 제목과 견준 글, 사용자는 상태 색으로 채우고 숫자를 크게 (Figma 01).
 * detail이면 사용자에게도 제목과 아래 글을 보여줘요 (하루 혈당)
 */
function Summary({ title, value, unit, sub, status, detail = false }) {
  const { guardian } = useSubject();
  if (guardian) {
    return (
      <section className={`flex flex-col gap-xs rounded-2xl border-[3px] p-lg ${TONE[status]}`}>
        <div className="flex items-center justify-between gap-md">
          <h2 className="text-sub font-medium text-muted">{title}</h2>
          <span className="rounded-full bg-page/50">
            <StatusChip status={status} />
          </span>
        </div>
        <BigValue value={value} unit={unit} />
        {sub && <p className="text-caption text-muted">{sub}</p>}
      </section>
    );
  }
  return (
    <section className={`flex items-center justify-between gap-md rounded-2xl p-lg text-white ${SOLID[status]}`}>
      <div className="min-w-0">
        <h2 className={detail ? "text-body" : "sr-only"}>{title}</h2>
        <p className="flex items-baseline gap-sm font-bold">
          <span className="text-[2.5rem] leading-[3rem]">{value}</span>
          <span className="text-title1 font-medium">{unit}</span>
        </p>
        {sub && <p className={detail ? "text-body" : "sr-only"}>{sub}</p>}
      </div>
      <StatusChip status={status} onSolid />
    </section>
  );
}

function BigValue({ value, unit }) {
  return (
    <p className="flex items-baseline gap-sm">
      <span className="text-[2.25rem] leading-[2.75rem] font-bold text-ink">{value}</span>
      <span className="text-sub font-medium text-muted">{unit}</span>
    </p>
  );
}

/** 덕이 한마디. 사용자는 맨 아래 노란 카드, 보호자는 덕이 위 말풍선 (덕이 버튼을 숨겼으면 카드) */
function Talk({ children }) {
  const { guardian } = useSubject();
  const { hideBot } = useDisplay();
  if (guardian && !hideBot) return <ChatBubble>{children}</ChatBubble>;
  return (
    <p className="flex items-center gap-md rounded-2xl bg-cream px-lg py-md text-message text-ink">
      <DeokiFace size={30} />
      <span className="min-w-0">{children}</span>
    </p>
  );
}

const Unit = ({ children }) => <span className="text-mini font-medium text-muted">{children}</span>;
const spoken = (values, text) => values.map((v, i) => `${WEEKDAYS[i]} ${v === null ? "기록 없음" : text(v)}`).join(", ");

/* ── 평균 혈당 ── */
const averages = (readings) => {
  const all = averageBySlot(readings);
  return all && { ...all, week: averageByWeekday(readings) };
};

export function ReportAveragePage() {
  return (
    <PeriodReport
      current="average"
      compute={averages}
      render={(stats, { days, before, past, note, manual }) => (
        <>
          <Summary
            title={manual ? `${days}일 평균 · 직접 입력 ${manual}번` : `${days}일 평균`}
            value={stats.average}
            unit="mg/dL"
            status={careLevelOf(stats.average).status}
            sub={before && changeText(past, stats.average - before.average, "", ["높아요", "낮아요"])}
          />
          {note}
          <Card title="요일별 평균 혈당" right={<Unit>목표 70~180</Unit>}>
            <WeekdayBars
              values={stats.week}
              max={Math.max(220, ...stats.week)}
              statusOf={(v) => careLevelOf(v).status}
              height={210}
              label={`요일별 평균 혈당(mg/dL): ${spoken(stats.week, (v) => v)}`}
            />
          </Card>
          <Talk>{averageLine(stats)}</Talk>
        </>
      )}
    />
  );
}

function changeText(past, diff, unit, [more, less]) {
  if (diff === 0) return `${past}와 같아요`.replace("일와", "일과");
  return `${past}보다 ${Math.abs(diff)}${unit} ${diff > 0 ? more : less}`;
}

/* ── 목표 범위 안 시간 ── */
const targets = (readings) => {
  const all = timeInRange(readings);
  return all && { ...all, week: targetByWeekday(readings) };
};

export function ReportTargetPage() {
  return (
    <PeriodReport
      current="target"
      compute={targets}
      needsSensor="목표 범위 안 시간은 혈당측정기 연결 후 확인 가능"
      render={(stats, { days, before, past }) => {
        const { percents: p } = stats;
        // 매우 낮음 · 매우 높음은 위험(빨강), 낮음 · 높음은 주의(주황)
        const parts = [
          ["매우 낮음", p.veryLow, "danger", "bg-sos"],
          ["낮음", p.low, "warn", "bg-warn"],
          ["목표", p.target, "ok", "bg-ok-text"],
          ["높음", p.high, "warn", "bg-warn"],
          ["매우 높음", p.veryHigh, "danger", "bg-sos"],
        ].filter(([, percent]) => percent > 0);
        return (
          <>
            <Card className="gap-sm">
              <h2 className="text-sub font-medium text-muted">{days}일 동안 목표 범위(70~180) 안</h2>
              <BigValue value={p.target} unit="%" />
              {before && (
                <p className="text-caption text-muted">
                  {changeText(past, p.target - before.percents.target, "%p", ["늘었어요", "줄었어요"])}
                </p>
              )}
              <div className="flex h-[14px] gap-[2px]" aria-hidden>
                {parts.map(([name, percent, , color]) => (
                  <span key={name} className={`min-w-[4px] rounded-[3px] ${color}`} style={{ flexGrow: percent, flexBasis: 0 }} />
                ))}
              </div>
              <ul className="flex flex-wrap gap-x-md gap-y-xs">
                {parts.map(([name, percent, status]) => (
                  <li key={name} className="flex items-center gap-xs text-mini font-medium text-muted">
                    <StatusMark status={status} />
                    {name} {percent}%
                  </li>
                ))}
              </ul>
            </Card>
            <Card title="요일별 목표 범위 안">
              <WeekdayBars
                values={stats.week}
                max={100}
                statusOf={targetStatus}
                text={(v) => `${v}%`}
                height={230}
                label={`요일별 목표 범위 안 비율: ${spoken(stats.week, (v) => `${v}%`)}`}
              />
            </Card>
            <Talk>{targetLine(stats)}</Talk>
          </>
        );
      }}
    />
  );
}

/* ── 낮은 · 높은 혈당 횟수 ── */
const counts = (kind) => (readings) => {
  const found = episodesOf(readings, kind);
  return found && { ...found, slots: countEpisodes(readings, kind) };
};
const COUNT = {
  low: { compute: counts("low"), limit: "70 미만", when: "언제 낮았나요", edge: "최저", name: "낮은 혈당" },
  high: { compute: counts("high"), limit: "180 초과", when: "언제 높았나요", edge: "최고", name: "높은 혈당" },
};
const SHOWN = 5;

export function ReportCountPage({ kind }) {
  return (
    <PeriodReport
      current={kind}
      compute={COUNT[kind].compute}
      render={(stats, more) => <Counts kind={kind} stats={stats} {...more} />}
    />
  );
}

function durationText(minutes) {
  if (minutes < 60) return `${minutes}분`;
  return minutes % 60 ? `${Math.floor(minutes / 60)}시간 ${minutes % 60}분` : `${minutes / 60}시간`;
}

function Counts({ kind, stats, days, before, past, note, manual }) {
  const { limit, when, edge, name } = COUNT[kind];
  const [all, setAll] = useState(false);
  const clock = useClock();
  const { list, weekdays } = stats;
  const severe = list.filter((e) => e.severe).length;
  // 요일 막대: 그 요일에 위험까지 간 적이 있으면 빨강
  const severeDays = new Set(list.filter((e) => e.severe).map((e) => new Date(dateKeyOf(e.at)).getUTCDay()));
  const status = (i) => (severeDays.has((i + 1) % 7) ? "danger" : "warn");

  return (
    <>
      <Summary
        title={`${days}일 동안 ${limit}`}
        value={list.length}
        unit="번"
        status={countStatus(list.length, severe)}
        sub={before && pastCount(past, before.list.length, list.length)}
      />
      {note}
      <Card title="요일별 횟수" right={<Unit>번</Unit>}>
        <WeekdayBars
          values={weekdays}
          max={Math.max(3, ...weekdays)}
          statusOf={(_, i) => status(i)}
          text={(v) => `${v}번`}
          height={150}
          label={`요일별 ${name} 횟수: ${spoken(weekdays, (v) => `${v}번`)}`}
        />
      </Card>
      {list.length > 0 && (
        <Card title={when}>
          <ul className="-mb-sm">
            {(all ? list : list.slice(0, SHOWN)).map((e) => (
              <li key={e.at} className="flex items-center gap-md py-[10px]">
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-body font-bold text-ink">
                    {formatDateKey(dateKeyOf(e.at))} <span className="whitespace-nowrap">{clock(e.at)}</span>
                  </span>
                  <span className="text-mini text-muted">
                    {[
                      e.value === null ? "측정 범위를 벗어남" : `${manual ? "기록" : edge} ${e.value}`,
                      manual ? "직접 입력" : e.minutes > 0 && durationText(e.minutes),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </span>
                <StatusChip status={e.severe ? "danger" : "warn"} />
              </li>
            ))}
          </ul>
          {list.length > SHOWN && (
            <button type="button" onClick={() => setAll(!all)} className="min-h-[48px] cursor-pointer text-sub font-medium text-brand-dark">
              {all ? "접기" : `${list.length - SHOWN}개 더 보기`}
            </button>
          )}
        </Card>
      )}
      <Talk>{countLine(stats.slots, name)}</Talk>
    </>
  );
}

function pastCount(past, before, now) {
  if (before === now) return `${past}에도 ${before}번이었어요`;
  return `${past} ${before}번보다 ${now > before ? "늘었어요" : "줄었어요"}`;
}

/* ── 하루 혈당 변화 ── */
const HOURS = [1, 6, 24].map((h) => ({ value: h, label: `${h}시간` }));
const FRESH_MS = 15 * 60 * 1000;

/** 고른 날은 주소의 ?date=2026-12-16 에 둬요 */
export function ReportDailyPage() {
  const { linkId } = useSubject();
  const [params, setParams] = useSearchParams();
  const date = safeDateKey(params.get("date"));
  const isToday = date === todayKey();
  const state = useLoad(
    useCallback(async () => {
      const { start, end } = dayRange(date);
      const [readings, schedules] = await Promise.all([
        fetchReadingsBetween(start, end, linkId),
        fetchSchedules(date, date, linkId).catch(() => []), // 일정은 없어도 그래프는 볼 수 있어요
      ]);
      return { readings, schedules };
    }, [date, linkId]),
  );
  const goTo = (key) => setParams(key === todayKey() ? {} : { date: key }, { replace: true });

  return (
    <Shell
      current="daily"
      bar={
        <DateBar onPrev={() => goTo(shiftDay(date, -1))} onNext={isToday ? null : () => goTo(shiftDay(date, 1))}>
          {formatDateKey(date)}
          {isToday && " · 오늘"}
        </DateBar>
      }
    >
      <LoadState state={state}>{(data) => <Day key={date} {...data} date={date} isToday={isToday} />}</LoadState>
    </Shell>
  );
}

function Day({ readings, schedules, date, isToday }) {
  const points = useMemo(() => dailyPoints(readings), [readings]);
  const marks = useMemo(
    () =>
      schedules
        .filter((s) => s.kind === "medicine" || s.kind === "meal")
        .map((s) => {
          const [h, m] = s.time.split(":").map(Number);
          return { minute: h * 60 + m, label: s.title || kindOf(s.kind).label };
        }),
    [schedules],
  );
  const { guardian } = useSubject();
  const clock = useClock();
  const [opened] = useState(() => Date.now());
  const [hours, setHours] = useState(24);
  const [away, setAway] = useState(false);
  const [backKey, setBackKey] = useState(0);
  if (points.length === 0) return <NoReadings />;

  const manual = readings.every((r) => r.reading_source === "manual");
  const values = points.map((p) => p.value);
  const last = points[points.length - 1];
  const fresh = isToday && !manual && opened - new Date(last.at).getTime() < FRESH_MS;

  return (
    <>
      <Summary
        detail
        title={fresh ? "지금 혈당" : `마지막 기록 · ${clock(last.at)}`}
        value={last.value}
        unit="mg/dL"
        status={careLevelOf(last.value).status}
        sub={`${isToday ? "오늘 " : ""}${manual ? `${points.length}번 기록 · ` : ""}최고 ${Math.max(...values)} · 최저 ${Math.min(...values)}`}
      />
      {manual && <InfoLine>직접 입력한 기록만 점으로 표시</InfoLine>}
      <Card className="gap-md">
        {!manual && <Segments label="보는 시간 폭" options={HOURS} value={hours} onChange={setHours} />}
        <DayChart
          points={points}
          mode={manual ? "dots" : "line"}
          hours={hours}
          isToday={fresh}
          guardian={guardian}
          marks={marks}
          onAway={setAway}
          backKey={backKey}
          label={`${formatDateKey(date)} 하루 혈당 그래프(mg/dL), 목표 범위 70~180. 기록 ${points.length}건.`}
        />
        {away && !manual && hours !== 24 && (
          <button
            type="button"
            onClick={() => setBackKey(backKey + 1)}
            className="flex min-h-[40px] cursor-pointer items-center gap-xs self-start rounded-full border border-brand-border px-md text-sub font-medium text-brand-dark active:bg-brand-subtle"
          >
            {fresh ? "현재 시각" : "마지막 기록"} <ArrowRight size={16} aria-hidden />
          </button>
        )}
      </Card>
      <Talk>{dayLine(points, clock)}</Talk>
    </>
  );
}

/* ── 측정기 사용량 ── */
export function ReportUsagePage() {
  return (
    <Shell current="usage">
      <SensorUsage />
    </Shell>
  );
}
