/*
 * 보호자 화면의 혈당 상태 (화면과 분리된 순수 함수)
 * 54 미만 · 250 초과 = 위험, 70 미만 · 180 초과 = 주의, 그 사이 = 정상
 */
export function careLevelOf(value) {
  if (value > 250) return { status: "danger", label: "높음" };
  if (value > 180) return { status: "warn", label: "높음" };
  if (value >= 70) return { status: "ok", label: "정상" };
  if (value >= 54) return { status: "warn", label: "낮음" };
  return { status: "danger", label: "낮음" };
}

/** 목표 범위 안 비율(%)의 상태. 70% 이상이면 정상 */
export const targetStatus = (percent) => (percent >= 70 ? "ok" : "warn");
/** 낮은 · 높은 혈당 횟수의 상태. severe는 54 미만 또는 250 초과까지 간 횟수 */
export const countStatus = (count, severe) => (severe > 0 ? "danger" : count > 0 ? "warn" : "ok");

export const STATUS_TEXT = { ok: "text-ok-text", warn: "text-warn-text", danger: "text-sos" };
