/*
 * 혈당측정기 사용량 계산 (화면과 분리된 순수 함수)
 * 날짜는 "2026-12-08" 같은 한국 날짜 키로 주고받아요.
 * 연동된 날은 0일째로 세요. 예) 12월 8일에 연동하고 오늘이 12월 18일이면 10일째.
 */
import { dayRange, isDateKey, shiftDay, todayKey } from "./dailyReport.js";
import { DAY_MS, formatDay } from "./reportPeriod.js";

/** 두 날짜 키 사이가 며칠인지 (to - from) */
export const daysBetween = (fromKey, toKey) =>
  Math.round((dayRange(toKey).start.getTime() - dayRange(fromKey).start.getTime()) / DAY_MS);

/**
 * 측정기 사용량.
 * @param {{ connected_on: string, wear_days: number }} sensor
 * @returns {{ day: number, wearDays: number, percent: number, replaceOn: string }}
 *   day: 몇 일째(0 ~ wearDays), percent: 0 ~ 100, replaceOn: 바꿀 날 키
 */
export function sensorUsage({ connected_on: connectedOn, wear_days: wearDays }, now = new Date()) {
  const passed = daysBetween(connectedOn, todayKey(now));
  const day = Math.min(Math.max(passed, 0), wearDays); // 미래 날짜면 0, 기간이 지나도 wearDays까지만
  return {
    day,
    wearDays,
    percent: Math.min(100, Math.round((day / wearDays) * 100)),
    replaceOn: shiftDay(connectedOn, wearDays),
  };
}

/**
 * 붙인 날로 고를 수 있는 범위: (오늘 - 쓸 수 있는 기간) ~ 오늘
 * @returns {{ min: string, max: string }}
 */
export function attachableRange(wearDays, now = new Date()) {
  const max = todayKey(now);
  return { min: shiftDay(max, -wearDays), max };
}

/** 날짜 키를 범위 안으로 맞춰요 (틀린 값이면 오늘) */
export function clampKey(key, { min, max }) {
  if (!isDateKey(key)) return max;
  if (key < min) return min;
  if (key > max) return max;
  return key;
}

/** "2026-12-08" → "12월 8일 (화)" */
export const formatDateKey = (key) => formatDay(dayRange(key).start);

/** 범위 안의 모든 날짜 키 (오래된 것부터) */
export function keysBetween({ min, max }) {
  const keys = [];
  for (let k = min; k <= max; k = shiftDay(k, 1)) keys.push(k);
  return keys;
}
