/*
 * 하루 혈당 변화 · 일일 리포트 계산 (화면과 분리된 순수 함수)
 * 서버 시각(measured_at)은 UTC, 화면의 날짜·시각은 한국 시각(KST) 기준이에요.
 * 날짜는 "2026-12-16" 같은 글자(날짜 키)로 주고받아요. 단위 mg/dL.
 */
import { DAY_MS, KST_OFFSET_MS, toKst } from "./reportPeriod.js";
import { timeInRange } from "./timeInRange.js";
import { averageBySlot, countHighs, countLows, LIMITS } from "./timeSlots.js";

const KEY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const pad = (n) => String(n).padStart(2, "0");

/** 시각 → 한국 날짜 키 "2026-12-16" */
export function dateKeyOf(date) {
  const kst = toKst(date);
  return `${kst.getUTCFullYear()}-${pad(kst.getUTCMonth() + 1)}-${pad(kst.getUTCDate())}`;
}

/** 오늘(한국 시각) 날짜 키 */
export const todayKey = (now = new Date()) => dateKeyOf(now);

/** 날짜 키가 맞는 형식이고 실제 있는 날인지 */
export function isDateKey(key) {
  const m = typeof key === "string" && key.match(KEY_PATTERN);
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
}

/**
 * 날짜 키 → 그 날 한국 시각 0시 ~ 다음 날 0시 (UTC Date)
 * @returns {{ start: Date, end: Date }}
 */
export function dayRange(key) {
  const [, y, mo, d] = key.match(KEY_PATTERN);
  const start = Date.UTC(+y, +mo - 1, +d) - KST_OFFSET_MS;
  return { start: new Date(start), end: new Date(start + DAY_MS) };
}

/** 하루씩 앞뒤로 옮긴 날짜 키 (n = -1 어제, +1 내일) */
export const shiftDay = (key, n) => dateKeyOf(new Date(dayRange(key).start.getTime() + n * DAY_MS));

/** 주소의 ?date= 값을 믿을 수 있는 날짜 키로. 틀렸거나 미래면 오늘 */
export function safeDateKey(key, now = new Date()) {
  const today = todayKey(now);
  return isDateKey(key) && key <= today ? key : today;
}

/** 그 날(한국 시각)에 잰 기록만 남겨요 */
export function readingsOfDay(readings, key) {
  const { start, end } = dayRange(key);
  return readings.filter((r) => {
    const t = new Date(r.measured_at).getTime();
    return t >= start.getTime() && t < end.getTime();
  });
}

/** 측정 시각 → 그 날 0시부터 몇 분째인지 (0~1439, 한국 시각) */
export function minuteOfDay(measuredAt) {
  const kst = toKst(measuredAt);
  return kst.getUTCHours() * 60 + kst.getUTCMinutes();
}

/** 측정 시각 → "08:00" (한국 시각) */
export const clockText = (measuredAt) => {
  const m = minuteOfDay(measuredAt);
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
};

/** 측정 시각 → "14시" (한국 시각) */
export const hourText = (measuredAt) => `${Math.floor(minuteOfDay(measuredAt) / 60)}시`;

/** 혈당 값 → 상태 문구 세 가지 중 하나 */
export const STATES = {
  target: "목표 범위 안",
  high: "높음",
  low: "낮음",
};
export function stateOf(value) {
  if (value < LIMITS.low.limit) return "low";
  if (value > LIMITS.high.limit) return "high";
  return "target";
}

/**
 * 그래프에 찍을 점 (숫자가 있는 기록만, 오래된 것부터)
 * @returns {{ minute: number, value: number, at: string }[]}
 */
export function dailyPoints(readings) {
  return readings
    .filter((r) => r.value_mg_dl !== null && r.value_mg_dl !== undefined)
    .map((r) => ({ minute: minuteOfDay(r.measured_at), value: r.value_mg_dl, at: r.measured_at }))
    .sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());
}

/** 가장 높은(또는 낮은) 기록. 같은 값이면 먼저 잰 것 */
function extreme(points, pick) {
  let best = null;
  for (const p of points) if (!best || pick(p.value, best.value)) best = p;
  return best && { value: best.value, at: best.at };
}

/**
 * 일일 리포트 숫자들.
 * 숫자가 있는 기록이 0건이면 null (화면은 빈 화면).
 * @returns {{
 *   average: number,
 *   highest: { value: number, at: string },
 *   lowest: { value: number, at: string },
 *   targetPercent: number, targetMinutes: number,
 *   lows: number, highs: number,
 *   summary: string,
 * } | null}
 */
export function dailySummary(readings) {
  const points = dailyPoints(readings);
  if (points.length === 0) return null;

  const tir = timeInRange(readings);
  const result = {
    average: averageBySlot(readings).average,
    highest: extreme(points, (a, b) => a > b),
    lowest: extreme(points, (a, b) => a < b),
    targetPercent: tir.percents.target,
    targetMinutes: tir.targetMinutesPerDay,
    lows: countLows(readings)?.total ?? 0,
    highs: countHighs(readings)?.total ?? 0,
  };
  return { ...result, summary: summaryText(result) };
}

/** 한 줄 요약 (안내 문구만) */
export function summaryText({ targetPercent, highest }) {
  let text = `하루의 ${targetPercent}%를 목표 범위에서 보냈어요.`;
  if (highest.value > LIMITS.high.limit) text += ` ${hourText(highest.at)}쯤 혈당이 조금 높았어요.`;
  return text;
}
