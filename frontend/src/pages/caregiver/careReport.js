/*
 * 보호자 보고서 계산 (화면과 분리된 순수 함수). 요일별로 묶거나, 목표를 벗어난 때를 하나씩 뽑아요.
 * 시각은 한국 시각(KST), 단위 mg/dL.
 */
import { dateKeyOf } from "../senior/dailyReport.js";
import { timeInRange } from "../senior/timeInRange.js";
import { averageBySlot, isBeyond } from "../senior/timeSlots.js";

/** 월요일부터 */
export const WEEKDAYS = ["월", "화", "수", "목", "금", "토", "일"];
const indexOf = (measuredAt) => (new Date(dateKeyOf(measuredAt)).getUTCDay() + 6) % 7;
const GAP_MS = 15 * 60 * 1000; // 이보다 길게 비면 이어진 시간으로 세지 않아요

function byWeekday(readings) {
  const days = WEEKDAYS.map(() => []);
  for (const r of readings) days[indexOf(r.measured_at)].push(r);
  return days;
}

/** 요일별 평균. 기록이 없는 요일은 null */
export const averageByWeekday = (readings) => byWeekday(readings).map((list) => averageBySlot(list)?.average ?? null);
/** 요일별 목표 범위 안 비율(%). 기록이 없는 요일은 null */
export const targetByWeekday = (readings) => byWeekday(readings).map((list) => timeInRange(list)?.percents.target ?? null);

/**
 * 목표를 벗어난 때를 하나씩 (최신순). 벗어났다가 돌아올 때까지가 1번이에요 (timeSlots.js countEpisodes와 같은 기준).
 * → { list: [{ at, minutes, value(가장 낮은·높은 값 | null), severe }], weekdays: [요일별 횟수] } | null(셀 기록 없음)
 */
export function episodesOf(readings, kind) {
  const list = [];
  let counted = 0;
  let now = null; // 지금 이어지는 것
  const sorted = [...readings].sort((a, b) => new Date(a.measured_at) - new Date(b.measured_at));
  for (const r of sorted) {
    const beyond = isBeyond(r, kind);
    if (beyond === null) continue;
    counted += 1;
    if (!beyond) {
      now = null;
      continue;
    }
    const time = new Date(r.measured_at).getTime();
    if (!now) {
      now = { at: r.measured_at, minutes: 0, value: null, severe: false, last: time };
      list.push(now);
    }
    if (time - now.last <= GAP_MS) now.minutes += Math.round((time - now.last) / 60000);
    now.last = time;
    const value = r.value_mg_dl ?? null;
    if (value === null) now.severe = true; // 잴 수 있는 범위도 벗어난 값
    else {
      now.value = now.value === null ? value : kind === "low" ? Math.min(now.value, value) : Math.max(now.value, value);
      if (kind === "low" ? value < 54 : value > 250) now.severe = true;
    }
  }
  if (counted === 0) return null;
  const weekdays = WEEKDAYS.map(() => 0);
  for (const e of list) weekdays[indexOf(e.at)] += 1;
  return { list: list.reverse(), weekdays };
}
