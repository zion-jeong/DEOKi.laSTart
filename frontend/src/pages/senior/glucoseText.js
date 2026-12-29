/*
 * 혈당 값 → 화면 색과 짧은 말 (화면과 분리된 순수 함수)
 * 안내 · 알림 문구만 써요. 진단이나 처방처럼 들리는 말은 넣지 않아요.
 */
import { clockText, dailyPoints } from "./dailyReport.js";
import { LIMITS, SLOT_HOURS } from "./timeSlots.js";

const VERY_HIGH = 250;
const VERY_LOW = 54;

/** 값 → 구간. 사용자 화면은 "정상", 보호자 화면은 "목표 범위 안"이라고 써요 */
export function levelOf(value) {
  if (value > VERY_HIGH) return { key: "veryHigh", label: "매우 높음", status: "danger" };
  if (value > LIMITS.high.limit) return { key: "high", label: "높음", status: "warn" };
  if (value >= LIMITS.low.limit) return { key: "target", label: "정상", status: "ok" };
  if (value >= VERY_LOW) return { key: "low", label: "낮음", status: "danger" };
  return { key: "veryLow", label: "매우 낮음", status: "danger" };
}

export const levelText = (value, guardian) => {
  const { key, label } = levelOf(value);
  return key === "target" && guardian ? "목표 범위 안" : label;
};

/** 큰 숫자 카드 바탕 (흰 글씨) */
export const SOLID = { ok: "bg-ok-text", warn: "bg-warn-solid", danger: "bg-sos" };
/** 옅은 카드 바탕과 글씨 */
export const SOFT = { ok: "bg-ok-subtle", warn: "bg-warn-subtle", danger: "bg-sos-subtle" };
export const TEXT = { ok: "text-ok-text", warn: "text-warn-text", danger: "text-sos" };

/** 최근 약 15분 동안의 흐름: "up" | "down" | "flat" | null(견줄 기록이 없음). 분당 1mg/dL 넘게 바뀌면 오르내림 */
export function trendOf(readings) {
  const points = dailyPoints(readings);
  const last = points[points.length - 1];
  if (!last) return null;
  const at = (p) => new Date(p.at).getTime();
  const before = points.find((p) => at(last) - at(p) <= 16 * 60 * 1000 && p !== last);
  if (!before) return null;
  const slope = (last.value - before.value) / ((at(last) - at(before)) / 60000);
  if (slope > 1) return "up";
  if (slope < -1) return "down";
  return "flat";
}

const FLOW = { up: "오르는 중이에요", down: "내려가는 중이에요", flat: "그대로 이어지고 있어요" };

/** 처음 화면 덕이 한마디. next는 다음 할 일 이름 */
export function homeLine(value, trend, next) {
  const { status, key } = levelOf(value);
  const flow = trend ? ` ${FLOW[trend]}.` : "";
  if (status === "ok") return `지금 혈당이 안정적이에요.${next ? `\n${next}도 잊지 마세요.` : ""}`;
  if (key === "high" || key === "veryHigh") return `혈당이 목표보다 높아요.${flow && `\n${flow.trim()}`}`;
  return "혈당이 낮아요.\n힘들면 응급 신고를 누르세요.";
}

const hourName = (h) => {
  if (h === 0 || h === 24) return "밤 12시";
  if (h < 6) return `새벽 ${h}시`;
  if (h < 12) return `아침 ${h}시`;
  if (h === 12) return "낮 12시";
  if (h < 18) return `오후 ${h - 12}시`;
  return `저녁 ${h - 12}시`;
};
const slotName = (i) => `${hourName(i * SLOT_HOURS)}~${hourName((i + 1) * SLOT_HOURS)}`;

export function targetLine({ percents }) {
  const high = percents.high + percents.veryHigh;
  const low = percents.low + percents.veryLow;
  if (percents.target >= 70) return "목표 범위에 있던 시간이 많았어요.";
  return high >= low ? "목표보다 높은 시간이 조금 많았어요." : "목표보다 낮은 시간이 조금 많았어요.";
}

export function countLine({ total, slots }, name) {
  if (total === 0) return `이 기간에는 ${name} 기록이 없어요.`;
  const most = Math.max(...slots);
  const top = slots.flatMap((n, i) => (n === most ? [i] : []));
  if (top.length > 2) return `모두 ${total}번, 여러 시간에 나뉘어 있었어요.`;
  return `모두 ${total}번, ${slotName(top[0])}에 많았어요.`;
}

export function averageLine({ slots }) {
  const filled = slots.flatMap((v, i) => (v === null ? [] : [{ v, i }]));
  const top = filled.reduce((a, b) => (b.v > a.v ? b : a));
  if (top.v <= LIMITS.high.limit) return `모든 시간대 평균이 목표 안이에요. 가장 높은 때는 ${slotName(top.i)}예요.`;
  return `${slotName(top.i)}에 조금 높아요.`;
}

/** 하루 이야기: 가장 높았던 때와 마지막 값 */
export function dayLine(points) {
  const top = points.reduce((a, b) => (b.value > a.value ? b : a));
  const last = points[points.length - 1];
  if (top.value <= LIMITS.high.limit) return "목표 범위에서 차분하게 이어졌어요.";
  if (last.value <= LIMITS.high.limit && last.value >= LIMITS.low.limit && last !== top) {
    return `${clockText(top.at)}에 ${top.value}까지 올랐다가 안정됐어요.`;
  }
  return `${clockText(top.at)}에 ${top.value}까지 올랐어요.`;
}
