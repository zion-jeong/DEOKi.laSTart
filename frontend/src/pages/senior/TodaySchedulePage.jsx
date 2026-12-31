import { Pencil, Plus } from "lucide-react";
import { useCallback, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";

import { fetchSchedules } from "../../api/schedules.js";
import { spokenClock } from "../../components/charts/format.js";
import Button from "../../components/ui/Button.jsx";
import { Page } from "../../components/ui/Screen.jsx";
import { LoadState } from "../../components/ui/States.jsx";
import Toast from "../../components/ui/Toast.jsx";
import { useLoad } from "../../hooks/useLoad.js";
import { isDateKey, shiftDay, todayKey } from "./dailyReport.js";
import DateBar from "./DateBar.jsx";
import { formatDateKey } from "./sensorUsage.js";
import { taskState } from "./tasks.js";

const LOOK = {
  missed: { box: "border-missed bg-warn-subtle", dot: "bg-warn", tag: "놓쳤어요", text: "text-warn-text" },
  now: { box: "border-now bg-ok-subtle", dot: "bg-ok-solid", tag: "지금 하세요", text: "text-ok-text" },
  later: { box: "border-card-line bg-page" },
  done: { box: "border-card-line bg-page", dim: true },
};

/*
 * 오늘 일정 (Figma 01 A′: 오늘 일정 · 일정 편집). 하루씩 넘겨 보고, [일정 편집]을 누르면 줄마다 수정하기와 [일정 추가]가 보여요.
 * 고른 날은 주소의 ?date=에 둬서 일정을 고치고 돌아와도 같은 날이 보여요.
 */
export default function TodaySchedulePage() {
  const navigate = useNavigate();
  const { state: from } = useLocation();
  const [params, setParams] = useSearchParams();
  const date = isDateKey(params.get("date")) ? params.get("date") : todayKey();
  const isToday = date === todayKey();
  const [editing, setEditing] = useState(Boolean(from?.saved));
  const state = useLoad(useCallback(() => fetchSchedules(date, date), [date]));
  const goTo = (key) => setParams(key === todayKey() ? {} : { date: key }, { replace: true });

  let action = null;
  if (!state.error && !state.loading) {
    action =
      editing || state.data.length === 0 ? (
        <Button onClick={() => navigate(`/my/schedule/new?date=${date}`)}>
          <Plus size={22} aria-hidden /> 일정 추가
        </Button>
      ) : (
        <Button onClick={() => setEditing(true)}>일정 편집</Button>
      );
  }

  return (
    <Page
      title={editing ? "일정 편집" : "오늘 일정"}
      back
      onBack={() => (editing ? setEditing(false) : navigate("/my"))}
      sub={
        <DateBar onPrev={() => goTo(shiftDay(date, -1))} onNext={() => goTo(shiftDay(date, 1))}>
          {formatDateKey(date)}
          {isToday && " · 오늘"}
        </DateBar>
      }
      className="pt-md!"
      gap="gap-sm"
      actions={action}
    >
      <LoadState state={state}>
        {(list) =>
          list.length === 0 ? (
            <p className="rounded-2xl bg-subtle px-lg py-3xl text-center text-body text-muted">이날은 정해 둔 일정이 없어요</p>
          ) : (
            <ul className="flex flex-col gap-sm">
              {list.map((s) => (
                <li key={s.schedule_id}>
                  <Item schedule={s} editing={editing} onEdit={() => navigate(`/my/schedule/${s.schedule_id}?date=${date}`)} />
                </li>
              ))}
            </ul>
          )
        }
      </LoadState>
      {from?.saved && <Toast>{from.saved}</Toast>}
    </Page>
  );
}

/** 지난날과 앞날은 상태 없이 이름과 시간만. 오늘만 놓쳤어요 · 지금 하세요를 붙여요 */
const stateOn = (s) => {
  if (s.done) return "done";
  return s.date === todayKey() ? taskState(s) : "later";
};

function Item({ schedule, editing, onEdit }) {
  const look = LOOK[editing ? "later" : stateOn(schedule)];
  const color = look.dim ? "text-ink-disabled" : "text-ink";
  return (
    <div className={`flex min-h-[84px] items-center gap-md rounded-xl border px-lg py-md ${look.box}`}>
      <div className="flex min-w-0 flex-1 flex-col gap-[2px]">
        <p className={`flex flex-wrap items-center gap-x-sm text-title2 ${color}`}>
          {look.dot && <span className={`size-[12px] shrink-0 rounded-full ${look.dot}`} aria-hidden />}
          {spokenClock(schedule.time)}
          {look.tag && <span className={`ml-auto text-body font-bold ${look.text}`}>{look.tag}</span>}
        </p>
        <p className={`text-title1 font-bold ${color}`}>
          {schedule.title}
          {look.dim && <span className="sr-only"> 완료</span>}
        </p>
      </div>
      {editing && <EditChip onClick={onEdit} label={`${schedule.title} 수정하기`} />}
    </div>
  );
}

/** 회색 알약 "수정하기" (일정 · 혈당 기록) */
export function EditChip({ onClick, label }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="flex min-h-[48px] shrink-0 cursor-pointer items-center"
    >
      <span className="flex items-center gap-xs rounded-full bg-fill px-md py-xs text-body font-medium text-muted">
        수정하기 <Pencil size={16} aria-hidden />
      </span>
    </button>
  );
}
