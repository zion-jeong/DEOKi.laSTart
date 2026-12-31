import { Check, ChevronDown, ChevronUp } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { fetchReadings } from "../../api/glucose.js";
import { fetchSchedules, markDone } from "../../api/schedules.js";
import { spokenClock } from "../../components/charts/format.js";
import { DeokiFace, SpeakIcon } from "../../components/ui/Art.jsx";
import { useEscape } from "../../components/ui/BottomSheet.jsx";
import Button from "../../components/ui/Button.jsx";
import ConfirmDialog from "../../components/ui/ConfirmDialog.jsx";
import LastValueCard from "../../components/ui/LastValueCard.jsx";
import Notice from "../../components/ui/Notice.jsx";
import { Page } from "../../components/ui/Screen.jsx";
import { SensorButton, SensorConnectCard, SensorWaiting } from "../../components/ui/SensorConnect.jsx";
import { Loading, LoadState } from "../../components/ui/States.jsx";
import { useAuth } from "../../hooks/useAuth.js";
import { useLoad } from "../../hooks/useLoad.js";
import { useSensor } from "../../hooks/useSensor.js";
import { clockText, dateKeyOf, todayKey } from "./dailyReport.js";
import { homeLine, levelOf, SOLID, trendOf } from "./glucoseText.js";
import { formatDateKey } from "./sensorUsage.js";
import { pickTasks, sortTasks } from "./tasks.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const STALE_MS = 15 * 60 * 1000; // 이보다 오래된 값이면 언제 잰 건지 함께 보여줘요
const loadReadings = () => fetchReadings();
const loadTasks = () => fetchSchedules(todayKey(), todayKey());

// 연결 카드를 숨겼는지. 이 휴대폰에만 저장해요
const HIDE_KEY = "deoki_hide_sensor_card";
function readHidden() {
  try {
    return localStorage.getItem(HIDE_KEY) === "1";
  } catch {
    return false;
  }
}

/*
 * 처음 화면 (Figma 01 A′: 측정기 연결 / 연결 전 / 연결 카드를 숨긴 뒤)
 * 최근 혈당 → 덕이 한마디 → 오늘 할 일 (놓친 일 · 지금 · 다음, 3개까지)
 */
export default function SeniorHome() {
  const { user } = useAuth();
  const readings = useLoad(loadReadings);
  const sensor = useSensor();
  const tasks = useLoad(loadTasks);
  const [now, setNow] = useState(() => new Date());

  // 켜 둔 동안 1분마다 새 혈당과 할 일 상태로 바꿔요
  const { reload } = readings;
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
      reload();
    }, 60 * 1000);
    return () => clearInterval(timer);
  }, [reload]);

  const list = tasks.data ? sortTasks(tasks.data, now) : [];
  const next = list.find((t) => t.state === "now" || t.state === "later")?.title;

  return (
    <Page title={`안녕하세요, ${user.name || user.username}님`} left={<SensorButton />} tab="senior" gap="gap-md" className="px-2xl!">
      {readings.loading || sensor.loading || tasks.loading ? (
        <Loading />
      ) : (
        <>
          <LoadState state={readings}>
            {(data) => <Glucose readings={data.readings} now={now} next={next} connected={Boolean(sensor.data)} />}
          </LoadState>
          <section className="mt-lg flex flex-col gap-md">
            <div className="flex items-center justify-between px-xs">
              <h2 className="text-title1 font-bold text-ink">오늘 할 일</h2>
              {list.length > 0 && (
                <p className="text-body text-muted">
                  {list.length}개 중 {list.filter((t) => t.done).length}개 완료
                </p>
              )}
            </div>
            <LoadState state={tasks}>{() => <Tasks list={list} state={tasks} />}</LoadState>
          </section>
        </>
      )}
    </Page>
  );
}

const Title = ({ dim = false }) => <h2 className={`px-xs text-title1 font-bold ${dim ? "text-ink-disabled" : "text-ink"}`}>혈당 상태</h2>;

function Glucose({ readings, now, next, connected }) {
  const latest = readings.find((r) => r.value_mg_dl !== null);
  const age = latest ? now - new Date(latest.measured_at) : Infinity;
  const recent = age <= DAY_MS ? latest : null;

  if (!connected) return <NoSensor reading={recent} />;
  if (!recent) {
    return (
      <>
        <Title dim />
        <SensorWaiting />
        <DeokiSays text={"측정기에서 혈당이 오면\n바로 알려 드릴게요."} />
      </>
    );
  }

  const value = recent.value_mg_dl;
  const { status, label } = levelOf(value);
  const day = dateKeyOf(recent.measured_at) === todayKey() ? "" : `${formatDateKey(dateKeyOf(recent.measured_at))} `;
  return (
    <>
      <Title />
      <Link
        to="/report/daily"
        aria-label={`혈당 ${value} mg/dL, ${label}. 눌러서 하루 혈당 보기`}
        className={`flex min-h-[170px] flex-col items-center justify-center rounded-2xl px-lg py-md text-center text-white ${SOLID[status]}`}
      >
        <span className="flex items-baseline gap-md">
          <span className="text-value-lg">{value}</span>
          <span className="text-[2.25rem] leading-[2.75rem] font-bold">mg/dL</span>
        </span>
        {(status !== "ok" || age > STALE_MS) && (
          <span className="text-status-lg">
            {[status !== "ok" && label, age > STALE_MS && `${day}${spokenClock(clockText(recent.measured_at))} 측정`].filter(Boolean).join(" · ")}
          </span>
        )}
      </Link>
      <DeokiSays text={homeLine(value, trendOf(readings), next)} />
    </>
  );
}

/** 측정기가 없을 때: 직접 입력한 값이 있으면 그 값, 숨기지 않았으면 연결 카드도 */
function NoSensor({ reading }) {
  const navigate = useNavigate();
  const [hidden, setHidden] = useState(readHidden);
  const [asking, setAsking] = useState(false);
  const input = (
    <Button onClick={() => navigate("/my/glucose/new")}>혈당 직접 입력</Button>
  );

  const hide = async () => {
    try {
      localStorage.setItem(HIDE_KEY, "1");
    } catch {
      // 저장이 막힌 브라우저에서는 이번에만 숨겨요
    }
    setHidden(true);
    setAsking(false);
  };

  return (
    <>
      <Title dim={!reading} />
      {reading && (
        <LastValueCard title="마지막 직접 입력" reading={reading}>
          {hidden && (
            <button
              type="button"
              onClick={() => navigate("/my/glucose/new")}
              className="mt-sm min-h-[56px] cursor-pointer rounded-xl bg-page text-button font-medium text-ink active:bg-fill"
            >
              직접 입력
            </button>
          )}
        </LastValueCard>
      )}
      {!hidden && <SensorConnectCard onHide={() => setAsking(true)} />}
      {!hidden && input}
      {hidden && !reading && (
        <>
          <p className="rounded-2xl bg-subtle px-lg py-2xl text-center text-title2 text-muted">아직 입력한 혈당이 없어요</p>
          {input}
        </>
      )}
      <DeokiSays
        text={
          hidden || reading
            ? reading
              ? "직접 입력한 혈당이에요.\n측정 후 바로 입력해 주세요."
              : "혈당을 재면\n바로 입력해 주세요."
            : "측정기를 연결하면\n혈당을 바로 알려 드릴게요."
        }
      />
      {asking && (
        <ConfirmDialog
          title="연결 카드를 숨길까요?"
          desc="왼쪽 상단 아이콘에서 언제든 연결할 수 있어요."
          confirm="숨기기"
          onConfirm={hide}
          onClose={() => setAsking(false)}
        />
      )}
    </>
  );
}

/** 덕이 한마디. 말하는 사람 아이콘을 누르면 [AI와 대화하기]가 떠요 */
function DeokiSays({ text }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  useEscape(open, close);
  return (
    <section aria-label="덕이 한마디" className="relative flex items-center gap-sm rounded-xl bg-brand-subtle px-md py-md">
      <DeokiFace size={32} />
      <p className="min-w-0 flex-1 text-message whitespace-pre-line text-ink">{text}</p>
      <button
        type="button"
        aria-label="덕이와 대화"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex size-[48px] shrink-0 cursor-pointer items-center justify-center rounded-full bg-page text-brand active:bg-brand-soft"
      >
        <SpeakIcon size={28} />
      </button>
      {open && (
        <>
          <button type="button" aria-label="닫기" tabIndex={-1} onClick={close} className="fixed inset-0 z-10 cursor-default" />
          <button
            type="button"
            autoFocus
            onClick={() => navigate("/talk", { state: { listen: true } })}
            className="absolute top-[calc(100%-8px)] right-0 z-10 flex min-h-[64px] cursor-pointer items-center gap-md rounded-2xl border-[1.5px] border-brand bg-page px-lg py-md text-status-lg text-brand-dark shadow-[0_4px_12px_#00000033] active:bg-brand-subtle"
          >
            <span className="flex size-[40px] items-center justify-center rounded-full bg-brand-soft text-brand">
              <SpeakIcon size={26} />
            </span>
            AI와 대화하기
          </button>
        </>
      )}
    </section>
  );
}

const HOLD_MS = 4000; // 누른 일은 잠깐 그대로 둬요. 잘못 눌렀을 때 바로 되돌릴 수 있게요

const LOOK = {
  missed: { box: "border-2 border-missed bg-warn-subtle", ring: "border-warn", tag: "놓쳤어요", text: "text-warn-text" },
  now: { box: "border-4 border-now bg-ok-subtle animate-glow", ring: "border-ok-solid", tag: "지금 하세요", text: "text-ok-text" },
  later: { box: "border-2 border-line bg-page", ring: "border-muted", text: "text-muted" },
  done: { box: "border-2 border-line bg-fill", ring: "border-ok-solid bg-ok-solid", dim: true },
};

function Tasks({ list, state }) {
  const [error, setError] = useState("");
  const [all, setAll] = useState(false);
  const [held, setHeld] = useState(null); // 방금 누른 뒤 잠깐 그대로 둘 일들의 번호
  const { data, setData } = state;

  useEffect(() => {
    if (!held) return undefined;
    const timer = setTimeout(() => setHeld(null), HOLD_MS);
    return () => clearTimeout(timer);
  }, [held]);

  const heldTasks = held?.map((id) => list.find((t) => t.schedule_id === id)).filter(Boolean);
  const shown = all ? list : (heldTasks ?? pickTasks(list));
  const nextId = list.find((t) => t.state === "later")?.schedule_id;
  const hiddenMissed = list.filter((t) => t.state === "missed" && !shown.includes(t)).length;

  const toggle = useCallback(
    async (task) => {
      const flip = (done) => setData(data.map((t) => (t.schedule_id === task.schedule_id ? { ...t, done } : t)));
      setError("");
      if (!all) setHeld(shown.map((t) => t.schedule_id));
      flip(!task.done); // 먼저 표시하고, 저장이 안 되면 되돌려요
      try {
        await markDone(task.schedule_id, task.date, !task.done);
      } catch (failure) {
        flip(task.done);
        setError(failure.message);
      }
    },
    [all, data, setData, shown],
  );

  if (list.length === 0) {
    return <p className="rounded-2xl bg-subtle px-lg py-2xl text-center text-body text-muted">오늘은 정해 둔 일이 없어요</p>;
  }
  return (
    <>
      {error && <Notice>{error}</Notice>}
      {shown.length === 0 && (
        <p className="flex min-h-[96px] items-center justify-center gap-sm rounded-xl bg-ok-subtle px-lg text-title1 font-bold text-ink">
          <Check size={28} strokeWidth={3} className="text-ok-text" aria-hidden />
          오늘 할 일을 모두 했어요
        </p>
      )}
      <ul className="flex flex-col gap-sm">
        {shown.map((task) => {
          const look = LOOK[task.state];
          const tag = look.tag ?? (task.schedule_id === nextId ? "다음 할 일" : "");
          return (
            <li key={task.schedule_id}>
              <button
                type="button"
                aria-pressed={task.done}
                onClick={() => toggle(task)}
                className={`flex min-h-[108px] w-full cursor-pointer items-center gap-lg rounded-xl px-lg py-md text-left ${look.box}`}
              >
                <span
                  className={`flex size-[52px] shrink-0 items-center justify-center rounded-full border-[3px] ${look.ring} ${task.done ? "text-white" : "bg-page"}`}
                  aria-hidden
                >
                  {task.done && <Check size={30} strokeWidth={3} />}
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="flex flex-wrap items-baseline gap-x-sm text-title2">
                    {tag && <span className={`font-medium ${look.text}`}>{tag}</span>}
                    <span className={look.dim ? "text-muted" : "font-medium text-muted"}>{spokenClock(task.time)}</span>
                  </span>
                  <span className={`text-large font-bold ${look.dim ? "text-muted" : "text-ink"}`}>
                    {task.title}
                    {task.done && <span className="sr-only"> 완료</span>}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {(all || shown.length < list.length) && list.length > 0 && (
        <button
          type="button"
          aria-expanded={all}
          onClick={() => {
            setHeld(null);
            setAll(!all);
          }}
          className="flex min-h-[56px] w-full cursor-pointer items-center justify-center gap-xs rounded-xl text-title2 font-medium text-brand-dark active:bg-brand-subtle"
        >
          {all ? "줄여서 보기" : hiddenMissed > 0 ? `놓친 일 ${hiddenMissed}개 더 · 모두 보기` : `오늘 할 일 모두 보기`}
          {all ? <ChevronUp size={22} aria-hidden /> : <ChevronDown size={22} aria-hidden />}
        </button>
      )}
    </>
  );
}
