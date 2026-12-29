import { Check, Nfc, Volume2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { fetchReadings } from "../../api/glucose.js";
import { fetchSchedules, markDone } from "../../api/schedules.js";
import { formatDateTime } from "../../components/charts/format.js";
import { DeokiFace } from "../../components/ui/Art.jsx";
import Notice from "../../components/ui/Notice.jsx";
import { Page } from "../../components/ui/Screen.jsx";
import { Loading, LoadState } from "../../components/ui/States.jsx";
import { useAuth } from "../../hooks/useAuth.js";
import { useLoad } from "../../hooks/useLoad.js";
import { todayKey } from "./dailyReport.js";
import { homeLine, levelOf, SOLID, trendOf } from "./glucoseText.js";
import { sortTasks } from "./tasks.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const STALE_MS = 15 * 60 * 1000; // 이보다 오래된 값이면 언제 잰 건지 함께 보여줘요
const loadReadings = () => fetchReadings();
const loadTasks = () => fetchSchedules(todayKey(), todayKey());

/*
 * 처음 화면 (Figma: USR_메인 647:83 / 혈당측정기 연결 전 647:110)
 * 최근 혈당 → 덕이 한마디 → 오늘 할 일 (놓친 일이 맨 위)
 */
export default function SeniorHome() {
  const { user } = useAuth();
  const readings = useLoad(loadReadings);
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
    <Page title={`안녕하세요, ${user.name || user.username}님`} tab="senior" gap="gap-md">
      {readings.loading || tasks.loading ? (
        <Loading />
      ) : (
        <>
          <LoadState state={readings}>
            {(data) => <Glucose readings={data.readings} now={now} next={next} />}
          </LoadState>
          <section className="mt-lg flex flex-col gap-md">
            <div className="flex items-center justify-between px-xs">
              <h2 className="text-title1 font-bold text-ink">오늘 할 일</h2>
              {list.length > 0 && (
                <p className="text-body font-medium text-muted">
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

function Glucose({ readings, now, next }) {
  const latest = readings.find((r) => r.value_mg_dl !== null);
  const age = latest ? now - new Date(latest.measured_at) : Infinity;

  if (age > DAY_MS) {
    return (
      <>
        <h2 className="px-xs text-title1 font-bold text-ink-disabled">혈당 상태</h2>
        <Link
          to="/settings/devices/connect"
          className="flex min-h-[130px] flex-col items-center justify-center gap-sm rounded-2xl border-2 border-dashed border-line-strong bg-subtle p-lg text-center active:bg-fill"
        >
          <span className="flex size-[52px] items-center justify-center rounded-full bg-brand text-white">
            <Nfc size={28} aria-hidden />
          </span>
          <span className="text-title1 font-bold text-brand-dark">눌러서 혈당측정기 연결하기</span>
        </Link>
        <DeokiSays text={"측정기를 연결하면\n혈당을 바로 알려 드릴게요."} />
      </>
    );
  }

  const value = latest.value_mg_dl;
  const { status, label } = levelOf(value);
  return (
    <>
      <h2 className="px-xs text-title1 font-bold text-ink">혈당 상태</h2>
      <Link
        to="/report/daily"
        aria-label={`혈당 ${value} mg/dL, ${label}. 눌러서 하루 혈당 보기`}
        className={`flex min-h-[140px] flex-col items-center justify-center rounded-2xl text-white ${SOLID[status]}`}
      >
        <span className="flex items-baseline gap-md font-bold">
          <span className="text-[3.75rem] leading-[4.25rem]">{value}</span>
          <span className="text-[2rem] leading-none">mg/dl</span>
        </span>
        {(status !== "ok" || age > STALE_MS) && (
          <span className="text-title2 font-medium">
            {[status !== "ok" && label, age > STALE_MS && `${formatDateTime(latest.measured_at)} 측정`]
              .filter(Boolean)
              .join(" · ")}
          </span>
        )}
      </Link>
      <DeokiSays text={homeLine(value, trendOf(readings), next)} />
    </>
  );
}

/** 덕이 한마디. 스피커를 누르면 소리 내어 읽어 줘요 */
function DeokiSays({ text }) {
  const speak = () => {
    window.speechSynthesis.cancel();
    const line = new SpeechSynthesisUtterance(text);
    line.lang = "ko-KR";
    line.rate = 0.9;
    window.speechSynthesis.speak(line);
  };
  return (
    <section aria-label="덕이 한마디" className="flex items-center gap-md rounded-xl bg-brand-subtle px-md py-md">
      <DeokiFace size={32} className="ml-sm" />
      <p className="min-w-0 flex-1 text-[1.1875rem] leading-[1.6875rem] font-medium whitespace-pre-line text-ink">{text}</p>
      {"speechSynthesis" in window && (
        <button
          type="button"
          aria-label="소리로 듣기"
          onClick={speak}
          className="flex size-[44px] shrink-0 cursor-pointer items-center justify-center rounded-full bg-page text-brand-border active:bg-brand-soft"
        >
          <Volume2 size={24} aria-hidden />
        </button>
      )}
    </section>
  );
}

const LOOK = {
  missed: { box: "border-2 border-warn bg-warn-subtle", ring: "border-warn", tag: "놓쳤어요", text: "text-warn-text" },
  now: { box: "border-4 border-ok-text bg-ok-subtle", ring: "border-ok-text", tag: "지금 하세요", text: "text-ok-text" },
  later: { box: "border-2 border-line bg-page", ring: "border-muted" },
  done: { box: "border-2 border-line bg-fill", ring: "border-ok-text bg-ok-text", dim: true },
};

function Tasks({ list, state }) {
  const [error, setError] = useState("");
  const { data, setData } = state;

  const toggle = useCallback(
    async (task) => {
      const flip = (done) => setData(data.map((t) => (t.schedule_id === task.schedule_id ? { ...t, done } : t)));
      setError("");
      flip(!task.done); // 먼저 표시하고, 저장이 안 되면 되돌려요
      try {
        await markDone(task.schedule_id, task.date, !task.done);
      } catch (failure) {
        flip(task.done);
        setError(failure.message);
      }
    },
    [data, setData],
  );

  if (list.length === 0) {
    return <p className="rounded-2xl bg-subtle px-lg py-2xl text-center text-body text-muted">오늘은 정해 둔 일이 없어요</p>;
  }
  return (
    <>
      {error && <Notice>{error}</Notice>}
      <ul className="flex flex-col gap-sm">
        {list.map((task) => {
          const look = LOOK[task.state];
          return (
            <li key={task.schedule_id}>
              <button
                type="button"
                aria-pressed={task.done}
                onClick={() => toggle(task)}
                className={`flex min-h-[96px] w-full cursor-pointer items-center gap-lg rounded-xl px-lg py-md text-left ${look.box}`}
              >
                <span
                  className={`flex size-[52px] shrink-0 items-center justify-center rounded-full border-[3px] ${look.ring} ${task.done ? "text-white" : "bg-page"}`}
                  aria-hidden
                >
                  {task.done && <Check size={30} strokeWidth={3} />}
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  {look.tag && <span className={`text-title2 font-medium ${look.text}`}>{look.tag}</span>}
                  <span className={`text-large font-bold ${look.dim ? "text-muted" : "text-ink"}`}>
                    {task.title}
                    {task.done && <span className="sr-only"> 완료</span>}
                  </span>
                </span>
                <span className={`shrink-0 text-title1 font-bold ${look.dim ? "text-muted" : "text-ink"}`}>{task.time}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}
