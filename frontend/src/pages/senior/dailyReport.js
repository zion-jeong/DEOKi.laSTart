/*
 * 하루 혈당 변화 · 일일 리포트 계산 (화면과 분리된 순수 함수)
 * 서버 시각(measured_at)은 UTC, 화면의 날짜·시각은 한국 시각(KST) 기준이에요.
 * 날짜는 "2026-12-16" 같은 글자(날짜 키)로 주고받아요. 단위 mg/dL.
 */
import { DAY_MS, KST_OFFSET_MS, toKst } from "./reportPeriod.js";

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
