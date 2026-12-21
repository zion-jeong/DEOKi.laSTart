/*
 * 보고서 기간 계산 (화면과 분리된 순수 함수)
 * 서버 시각(measured_at)은 UTC이고, 화면의 날짜·시간대는 한국 시각(KST, UTC+9) 기준이에요.
 * 한국은 서머타임이 없어서 9시간을 더하면 한국 시각이 돼요.
 */
export const PERIODS = [7, 14, 30, 60];
export const DAY_MS = 24 * 60 * 60 * 1000;
export const KST_OFFSET_MS = 9 * 60 * 60 * 1000;

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

/** 한국 시각으로 옮긴 Date (getUTC…로 읽으면 한국 시각 값이 나와요) */
export const toKst = (date) => new Date(new Date(date).getTime() + KST_OFFSET_MS);

/**
 * 오늘을 끝으로 하는 days일 기간. 오늘 포함 days일이라 시작은 (days-1)일 전 한국 시각 0시.
 * @returns {{ start: Date, end: Date }} end는 지금 시각
 */
export function periodRange(days, now = new Date()) {
  const kst = toKst(now);
  const todayStart = Date.UTC(kst.getUTCFullYear(), kst.getUTCMonth(), kst.getUTCDate()) - KST_OFFSET_MS;
  return { start: new Date(todayStart - (days - 1) * DAY_MS), end: new Date(now) };
}

/** Date → "12월 10일 (목)" (한국 시각) */
export function formatDay(date) {
  const kst = toKst(date);
  return `${kst.getUTCMonth() + 1}월 ${kst.getUTCDate()}일 (${WEEKDAYS[kst.getUTCDay()]})`;
}

/** 기간 → "12월 10일 (목) ~ 12월 16일 (수)" */
export const formatPeriod = ({ start, end }) => `${formatDay(start)} ~ ${formatDay(end)}`;
