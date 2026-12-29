/*
 * 병원 제출용 리포트 숫자 (화면과 분리된 순수 함수). 진료 참고용이고 진단이 아니에요.
 */
import { dateKeyOf } from "../senior/dailyReport.js";
import { DAY_MS } from "../senior/reportPeriod.js";
import { timeInRange } from "../senior/timeInRange.js";
import { averageBySlot, countHighs, countLows } from "../senior/timeSlots.js";

const VERY_LOW = 54;

/** 값이 54 아래로 내려간 횟수 (이어진 기록은 1회) */
function countVeryLows(readings) {
  let count = 0;
  let inside = false;
  for (const { value_mg_dl: value } of [...readings].reverse()) {
    if (value === null) continue;
    if (value < VERY_LOW && !inside) count += 1;
    inside = value < VERY_LOW;
  }
  return count;
}

/** 숫자가 있는 기록이 없으면 null */
export function hospitalReport(readings, schedules, range) {
  const all = averageBySlot(readings);
  if (!all) return null;
  const days = Math.max(1, Math.round((range.end - range.start) / DAY_MS));
  const { percents } = timeInRange(readings);

  const byDay = new Map();
  for (const r of readings) {
    const key = dateKeyOf(r.measured_at);
    byDay.set(key, [...(byDay.get(key) ?? []), r]);
  }
  const rows = [...byDay.keys()].sort().flatMap((key) => {
    const list = byDay.get(key);
    const day = averageBySlot(list);
    if (!day) return [];
    const values = list.map((r) => r.value_mg_dl).filter((v) => v !== null);
    const meds = schedules?.filter((s) => s.date === key && s.kind === "medicine") ?? [];
    return {
      key,
      ...day,
      high: Math.max(...values),
      low: Math.min(...values),
      medicine: meds.length > 0 ? `${meds.filter((m) => m.done).length} / ${meds.length}` : "–",
    };
  });

  return {
    average: all.average,
    slots: all.slots,
    gmi: (3.31 + 0.02392 * all.average).toFixed(1), // 평균 혈당으로 어림한 당화혈색소
    target: percents.target,
    high: percents.high + percents.veryHigh,
    low: percents.low + percents.veryLow,
    lows: countLows(readings).total,
    veryLows: countVeryLows(readings),
    highs: countHighs(readings).total,
    recorded: Math.min(100, Math.round((rows.length / days) * 100)),
    perDay: (readings.length / days).toFixed(1),
    rows,
  };
}
