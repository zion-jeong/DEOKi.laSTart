/*
 * 시간대별 저혈당·고혈당 횟수와 평균 혈당 계산 (화면과 분리된 순수 함수)
 * 하루를 3시간씩 8칸(0~3시 … 21~24시, 한국 시각)으로 나누고, 고른 기간의 기록을 칸별로 모아요. 단위 mg/dL.
 */
import { toKst } from "./reportPeriod.js";

export const SLOT_HOURS = 3;
export const SLOT_COUNT = 24 / SLOT_HOURS; // 8칸
/** 아래 눈금 0, 3, 6 … 24 */
export const SLOT_TICKS = Array.from({ length: SLOT_COUNT + 1 }, (_, i) => i * SLOT_HOURS);
/** 칸 이름 "0시~3시" (화면 읽기 프로그램용) */
export const slotLabel = (i) => `${i * SLOT_HOURS}시~${(i + 1) * SLOT_HOURS}시`;

export const LIMITS = {
  low: { limit: 70, text: "70 미만" }, // 70 미만이면 저혈당 기준
  high: { limit: 180, text: "180 초과" }, // 180 초과면 고혈당 기준
};

/** 측정 시각(UTC) → 한국 시각 몇 번째 칸인지 (0~7) */
export function slotOf(measuredAt) {
  return Math.floor(toKst(measuredAt).getUTCHours() / SLOT_HOURS);
}

/**
 * 기록 하나가 기준을 넘었는지. 셀 수 없는 기록이면 null.
 * 측정 범위를 벗어나 숫자가 없는 기록(glucose_level out_low/out_high)도 셉니다.
 */
export function isBeyond({ value_mg_dl: value, glucose_level: level }, kind) {
  if (value === null || value === undefined) {
    if (level === "out_low") return kind === "low";
    if (level === "out_high") return kind === "high";
    return null;
  }
  return kind === "low" ? value < LIMITS.low.limit : value > LIMITS.high.limit;
}

/** 오래된 것부터 (서버는 최신순으로 줘요). 원래 배열은 바꾸지 않아요 */
const byTime = (readings) =>
  [...readings].sort((a, b) => new Date(a.measured_at).getTime() - new Date(b.measured_at).getTime());

/**
 * 시간대별 횟수. 기준을 넘었다가 돌아올 때까지를 1회로 세고, 처음 넘은 시각의 칸에 넣어요.
 * 셀 수 있는 기록이 0건이면 null (화면은 "혈당측정기를 연결해 주세요"를 보여줌).
 * @param {"low"|"high"} kind
 * @returns {{ total: number, slots: number[] } | null}
 */
export function countEpisodes(readings, kind) {
  const slots = Array(SLOT_COUNT).fill(0);
  let counted = 0;
  let inside = false; // 지금 기준을 넘은 상태인지
  for (const reading of byTime(readings)) {
    const beyond = isBeyond(reading, kind);
    if (beyond === null) continue;
    counted += 1;
    if (beyond && !inside) slots[slotOf(reading.measured_at)] += 1;
    inside = beyond;
  }
  if (counted === 0) return null;
  return { total: slots.reduce((a, b) => a + b, 0), slots };
}

export const countLows = (readings) => countEpisodes(readings, "low");
export const countHighs = (readings) => countEpisodes(readings, "high");

/**
 * 기간 전체 평균과 시간대별 평균 (반올림한 정수).
 * 숫자가 있는 기록만 평균에 넣어요. 기록이 없는 칸은 null (막대를 그리지 않음).
 * 숫자가 있는 기록이 0건이면 null.
 * @returns {{ average: number, slots: (number|null)[] } | null}
 */
export function averageBySlot(readings) {
  const sums = Array(SLOT_COUNT).fill(0);
  const counts = Array(SLOT_COUNT).fill(0);
  for (const { value_mg_dl: value, measured_at: at } of readings) {
    if (value === null || value === undefined) continue;
    const i = slotOf(at);
    sums[i] += value;
    counts[i] += 1;
  }
  const total = counts.reduce((a, b) => a + b, 0);
  if (total === 0) return null;
  return {
    average: Math.round(sums.reduce((a, b) => a + b, 0) / total),
    slots: sums.map((sum, i) => (counts[i] ? Math.round(sum / counts[i]) : null)),
  };
}
