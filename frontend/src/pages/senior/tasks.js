/*
 * 오늘 할 일의 상태 (화면과 분리된 순수 함수)
 * done(했음) · missed(놓침) · now(지금) · later(나중)
 * 정한 시간 10분 전부터 1시간 뒤까지는 "지금", 그 뒤로는 "놓침"이에요.
 */
import { minuteOfDay } from "./dailyReport.js";

const EARLY = 10;
const LATE = 60;
const ORDER = { missed: 0, now: 1, later: 2, done: 3 };

const minutes = (time) => {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
};

export function taskState({ done, time }, now = new Date()) {
  if (done) return "done";
  const passed = minuteOfDay(now) - minutes(time);
  if (passed > LATE) return "missed";
  return passed >= -EARLY ? "now" : "later";
}

/** 놓친 일 → 지금 할 일 → 나중 → 한 일 순 (같으면 시간 순) */
export function sortTasks(schedules, now = new Date()) {
  return schedules
    .map((s) => ({ ...s, state: taskState(s, now) }))
    .sort((a, b) => ORDER[a.state] - ORDER[b.state] || a.time.localeCompare(b.time));
}

/** 처음 화면에 보여줄 일의 수 */
const HOME_LIMIT = 3;

/**
 * 처음 화면에 보여줄 일만 골라요 (sortTasks 결과를 넣어요).
 * 놓친 일 · 지금 할 일 · 다음 할 일을 하나씩 먼저 넣고, 자리가 남으면 놓친 일 → 지금 → 다음 순으로 채워요.
 */
export function pickTasks(sorted, limit = HOME_LIMIT) {
  const open = sorted.filter((t) => t.state !== "done");
  const [missed, now, later] = ["missed", "now", "later"].map((state) => open.filter((t) => t.state === state));
  const first = [missed[0], now[0], now[1] ?? later[0]].filter(Boolean); // 지금 할 일이 둘이면 다음 할 일보다 먼저예요
  const picked = [...first, ...open.filter((t) => !first.includes(t))].slice(0, limit);
  return open.filter((t) => picked.includes(t));
}
