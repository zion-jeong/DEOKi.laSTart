/*
 * 목표 혈당 시간 계산 (화면과 분리된 순수 함수)
 * 혈당 기록을 다섯 구간으로 나눠, 구간마다 몇 %였는지 셉니다. 단위 mg/dL.
 */

// 위에서 아래 순서 = 화면 막대 순서
export const RANGES = [
  { key: "veryHigh", label: "매우 높음", range: "250 초과" },
  { key: "high", label: "높음", range: "181–250" },
  { key: "target", label: "목표", range: "70–180" },
  { key: "low", label: "낮음", range: "54–69" },
  { key: "veryLow", label: "매우 낮음", range: "54 미만" },
];

/** 기록 하나가 어느 구간인지. 셀 수 없는 기록이면 null */
export function rangeOf({ value_mg_dl: value, glucose_level: level }) {
  if (value === null || value === undefined) {
    // 측정 범위를 벗어나 숫자가 없는 기록
    if (level === "out_high") return "veryHigh";
    if (level === "out_low") return "veryLow";
    return null;
  }
  if (value > 250) return "veryHigh";
  if (value > 180) return "high";
  if (value >= 70) return "target";
  if (value >= 54) return "low";
  return "veryLow";
}

/** 정수 %로 반올림하되 합이 꼭 100이 되게 맞춘다 (나머지가 큰 쪽부터 1씩 더함) */
function roundTo100(counts, total) {
  const exact = counts.map((n) => (n / total) * 100);
  const rounded = exact.map(Math.floor);
  let left = 100 - rounded.reduce((a, b) => a + b, 0);
  const order = exact.map((v, i) => [v - Math.floor(v), i]).sort((a, b) => b[0] - a[0]);
  for (const [, i] of order) {
    if (left <= 0) break;
    rounded[i] += 1;
    left -= 1;
  }
  return rounded;
}

/**
 * 구간별 비율을 계산한다.
 * 셀 수 있는 기록이 0건이면 계산하지 않고 null을 돌려준다 (화면은 빈 화면을 보여줌).
 * @returns {{ total: number, percents: Record<string, number>, targetMinutesPerDay: number } | null}
 */
export function timeInRange(readings) {
  const counts = Object.fromEntries(RANGES.map((r) => [r.key, 0]));
  let total = 0;
  for (const reading of readings) {
    const key = rangeOf(reading);
    if (!key) continue;
    counts[key] += 1;
    total += 1;
  }
  if (total === 0) return null;

  const rounded = roundTo100(
    RANGES.map((r) => counts[r.key]),
    total,
  );
  const percents = Object.fromEntries(RANGES.map((r, i) => [r.key, rounded[i]]));
  // 하루 24시간 중 목표 범위에 있던 시간 (분)
  const targetMinutesPerDay = Math.round((counts.target / total) * 24 * 60);
  return { total, percents, targetMinutesPerDay };
}

/** 1008 → "16시간 48분" */
export function formatMinutes(minutes) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}분`;
  if (m === 0) return `${h}시간`;
  return `${h}시간 ${m}분`;
}
