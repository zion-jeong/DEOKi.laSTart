import { ChevronLeft, ChevronRight, Filter } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

import { fetchSchedules, kindOf, KINDS } from "../api/schedules.js";
import Button from "../components/ui/Button.jsx";
import { Checkbox, RadioMark } from "../components/ui/controls.jsx";
import { Page } from "../components/ui/Screen.jsx";
import { LoadState } from "../components/ui/States.jsx";
import { IconButton } from "../components/ui/TopBar.jsx";
import { PickerSheet } from "../components/ui/WheelSheet.jsx";
import { useSubject } from "../hooks/useCare.js";
import { useLoad } from "../hooks/useLoad.js";
import { isDateKey, todayKey } from "./senior/dailyReport.js";
import { formatDateKey } from "./senior/sensorUsage.js";

const WEEK = ["일", "월", "화", "수", "목", "금", "토"];
const ALL = KINDS.map((k) => k.value);
const pad = (n) => String(n).padStart(2, "0");
const lastDay = (month) => new Date(+month.slice(0, 4), +month.slice(5), 0).getDate();
const shiftMonth = (month, n) => {
  const d = new Date(+month.slice(0, 4), +month.slice(5) - 1 + n, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
};

/*
 * 달력 · 일정 관리 (Figma: 647:4678 · 4841, 사용자와 보호자가 같이 써요)
 * 처음에는 날짜마다 이름표가 보이고, 날짜를 누르면 점 + 그 날 일정 목록으로 바뀌어요.
 * 고른 날은 주소의 ?date=에 둬서 일정을 고치고 돌아와도 같은 날이 보여요.
 */
export default function CalendarPage() {
  const { guardian, senior, linkId, canEdit } = useSubject();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const picked = isDateKey(params.get("date")) ? params.get("date") : null;
  const [month, setMonth] = useState((picked ?? todayKey()).slice(0, 7));
  const [shown, setShown] = useState(ALL);
  const [filtering, setFiltering] = useState(false);
  const [editing, setEditing] = useState(false);

  const load = useCallback(() => fetchSchedules(`${month}-01`, `${month}-${lastDay(month)}`, linkId), [month, linkId]);
  const state = useLoad(load);
  const visible = useMemo(() => (state.data ?? []).filter((s) => shown.includes(s.kind)), [state.data, shown]);

  const base = guardian ? `/g/care/${linkId}/calendar` : "/my/calendar";
  const pick = (date) => {
    setParams(date ? { date } : {}, { replace: true });
    setEditing(false);
  };
  const move = (n) => {
    setMonth(shiftMonth(month, n));
    pick(null);
  };
  const filtered = shown.length < ALL.length;

  return (
    <Page
      title={guardian ? `${senior.name}님 일정` : "달력 · 일정 관리"}
      back
      onBack={() => navigate(guardian ? `/g/care/${linkId}` : "/my")}
      actions={
        canEdit && !state.error && <Button onClick={() => navigate(`${base}/new${picked ? `?date=${picked}` : ""}`)}>일정 추가</Button>
      }
    >
      <div className="flex items-center justify-between py-md">
        <RoundArrow label="지난달" icon={ChevronLeft} onClick={() => move(-1)} />
        <h2 className="text-title1 font-bold text-ink" aria-live="polite">
          {+month.slice(0, 4)}년 {+month.slice(5)}월
        </h2>
        <RoundArrow label="다음 달" icon={ChevronRight} onClick={() => move(1)} />
      </div>
      <LoadState state={state}>
        {() => (
          <>
            <Month
              month={month}
              schedules={visible}
              picked={picked}
              onPick={(d) => pick(d === picked ? null : d)}
              filtered={filtered}
              onFilter={() => setFiltering(true)}
            />
            {picked?.startsWith(month) && (
              <DayList
                date={picked}
                schedules={visible.filter((s) => s.date === picked)}
                canEdit={canEdit}
                editing={editing}
                onToggleEdit={() => setEditing(!editing)}
                onOpen={(s) => navigate(`${base}/${s.schedule_id}?date=${s.date}`)}
              />
            )}
          </>
        )}
      </LoadState>
      {filtering && (
        <FilterSheet
          shown={shown}
          onClose={() => setFiltering(false)}
          onDone={(kinds) => {
            setShown(kinds);
            setFiltering(false);
          }}
        />
      )}
    </Page>
  );
}

function RoundArrow({ label, icon: Icon, onClick }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="flex size-[40px] cursor-pointer items-center justify-center rounded-full bg-fill text-muted active:bg-line"
    >
      <Icon size={20} aria-hidden />
    </button>
  );
}

function Month({ month, schedules, picked, onPick, filtered, onFilter }) {
  const first = new Date(+month.slice(0, 4), +month.slice(5) - 1, 1).getDay();
  const days = Array.from({ length: lastDay(month) }, (_, i) => `${month}-${pad(i + 1)}`);
  const kindsOn = useMemo(() => {
    const map = {};
    for (const s of schedules) (map[s.date] ??= new Set()).add(s.kind);
    return map;
  }, [schedules]);
  const today = todayKey();
  const used = KINDS.filter((k) => schedules.some((s) => s.kind === k.value));

  return (
    <section aria-label="달력">
      <div className="grid grid-cols-7 text-center">
        {WEEK.map((w, i) => (
          <span key={w} className={`pb-md text-body font-medium ${i === 0 ? "text-sos" : "text-muted"}`}>
            {w}
          </span>
        ))}
        {days.map((date, i) => {
          const kinds = [...(kindsOn[date] ?? [])].map(kindOf);
          const on = date === picked;
          const sunday = (first + i) % 7 === 0;
          return (
            <button
              key={date}
              type="button"
              style={i === 0 ? { gridColumnStart: first + 1 } : undefined}
              aria-pressed={on}
              aria-current={date === today ? "date" : undefined}
              aria-label={`${formatDateKey(date)}${kinds.length ? `, ${kinds.map((k) => k.label).join(" · ")}` : ""}`}
              onClick={() => onPick(date)}
              className={`flex cursor-pointer flex-col items-center gap-[2px] rounded-xl px-[1px] pt-[6px] active:bg-fill ${picked ? "min-h-[58px]" : "min-h-[73px] pb-sm"}`}
            >
              <span
                className={`flex size-[34px] items-center justify-center rounded-full text-[1.3125rem] font-medium ${
                  on ? "bg-brand font-bold text-on-brand" : sunday ? "text-sos" : "text-ink"
                } ${date === today && !on ? "ring-2 ring-brand-border" : ""}`}
              >
                {i + 1}
              </span>
              {picked ? (
                <span className="flex h-[8px] items-center gap-[3px]">
                  {kinds.map((k) => (
                    <span key={k.value} className={`size-[6px] rounded-full ${k.dot}`} />
                  ))}
                </span>
              ) : (
                kinds.map((k) => (
                  <span key={k.value} className={`w-full rounded-[4px] px-xs text-left text-tab font-medium ${k.tag}`}>
                    {k.short}
                  </span>
                ))
              )}
            </button>
          );
        })}
      </div>
      {/* 색 설명 + 표시 항목 고르기 */}
      <div className="flex items-center gap-sm pt-md">
        <p className="flex min-w-0 flex-1 flex-wrap gap-x-lg gap-y-xs text-caption text-muted">
          {used.map((k) => (
            <span key={k.value} className="flex items-center gap-xs">
              <span className={`size-[8px] rounded-full ${k.dot}`} aria-hidden />
              {k.label}
            </span>
          ))}
        </p>
        <IconButton
          label={filtered ? "표시 항목 고르기, 일부만 보는 중" : "표시 항목 고르기"}
          onClick={onFilter}
          className="shrink-0"
        >
          <Filter size={24} />
          {filtered && <span className="absolute top-[6px] right-[4px] size-[8px] rounded-full bg-sos" />}
        </IconButton>
      </div>
    </section>
  );
}

function DayList({ date, schedules, canEdit, editing, onToggleEdit, onOpen }) {
  return (
    <section className="pt-md">
      <div className="flex items-baseline gap-sm px-xs pb-sm">
        <h3 className="text-title2 font-bold text-ink">{formatDateKey(date)}</h3>
        <span className="flex-1 text-caption text-muted">{schedules.length}개</span>
        {canEdit && schedules.length > 0 && (
          <button type="button" onClick={onToggleEdit} className="cursor-pointer p-xs text-body font-medium text-brand-dark">
            {editing ? "완료" : "편집"}
          </button>
        )}
      </div>
      {schedules.length === 0 && <p className="py-xl text-center text-body text-muted">이날은 일정이 없어요</p>}
      <ul>
        {schedules.map((s) => {
          const row = "flex min-h-[57px] w-full items-center gap-md border-b border-line px-xs py-sm text-left text-body font-medium";
          const color = s.done ? "text-ink-disabled" : "text-ink";
          const body = (
            <>
              <span>{s.time}</span>
              <span className="min-w-0 flex-1">
                {s.title}
                {s.done && <span className="sr-only"> 완료</span>}
              </span>
            </>
          );
          return (
            <li key={s.schedule_id}>
              {editing ? (
                <button type="button" onClick={() => onOpen(s)} className={`${row} ${color} cursor-pointer active:bg-fill`}>
                  {body}
                  <ChevronRight size={20} className="text-ink" aria-label="수정" />
                </button>
              ) : (
                <div className={`${row} ${color}`}>{body}</div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** 표시 항목 (Figma: 전체 표시 / 선택) */
function FilterSheet({ shown, onClose, onDone }) {
  const [some, setSome] = useState(shown.length < ALL.length);
  const [kinds, setKinds] = useState(shown);
  const radio = "flex w-full cursor-pointer items-center gap-md py-md text-title2";
  return (
    <PickerSheet title="표시 항목" onClose={onClose} onDone={() => onDone(some ? kinds : ALL)}>
      <div role="radiogroup" aria-label="표시 항목">
        <button type="button" role="radio" aria-checked={!some} onClick={() => setSome(false)} className={radio}>
          <RadioMark on={!some} />
          전체 표시
        </button>
        <button type="button" role="radio" aria-checked={some} onClick={() => setSome(true)} className={radio}>
          <RadioMark on={some} />
          선택
        </button>
      </div>
      {some && (
        <div className="rounded-xl bg-subtle px-lg py-sm">
          {KINDS.map((k) => (
            <Checkbox
              key={k.value}
              className="py-sm"
              checked={kinds.includes(k.value)}
              onChange={(on) => setKinds(on ? [...kinds, k.value] : kinds.filter((v) => v !== k.value))}
            >
              <span className="flex items-center gap-sm">
                <span className={`size-[10px] rounded-full ${k.dot}`} aria-hidden />
                {k.label}
              </span>
            </Checkbox>
          ))}
        </div>
      )}
    </PickerSheet>
  );
}
