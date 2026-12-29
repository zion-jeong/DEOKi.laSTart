/*
 * 돌보는 분 한 명의 상태 → 색 점과 짧은 말 (화면과 분리된 순수 함수)
 * senior.readings가 null이면 서버가 아직 혈당을 주지 않는 상태예요. 값을 지어내지 않아요.
 */
import { isEmergency } from "../../hooks/useAlertWatch.js";
import { dailyPoints } from "../senior/dailyReport.js";
import { levelOf, trendOf } from "../senior/glucoseText.js";

/** 위급 알림이 이 분의 것인지. 서버가 누구인지 안 알려주면 돌보는 분이 한 명일 때만 이어요 */
export const alertOf = (alerts, senior, count) =>
  alerts.find((a) => isEmergency(a) && (a.senior ? a.senior.link_id === senior.link_id : count === 1));

export const emergencyName = (alert) => (alert.alert_type === "sos" ? "SOS 요청" : "위급 알림");

/** → { status: 점 색, text, last: 마지막 기록 | null } */
export function careStatus(senior, alert) {
  const last = dailyPoints(senior.readings ?? []).at(-1) ?? null;
  const level = last && levelOf(last.value);
  const glucose = level && (level.status === "ok" ? "안정적" : `혈당 ${level.label}`);
  if (alert) return { status: "danger", text: [glucose, emergencyName(alert)].filter(Boolean).join(" · "), last };
  if (senior.readings === null) return { status: undefined, text: senior.relation, last };
  if (!last) return { status: "none", text: senior.sensor_connected === false ? "혈당측정기 연결 안 됨" : "오늘 혈당 기록 없음", last };
  return { status: level.status, text: glucose, last };
}

const FLOW = {
  up: "혈당이 오르는 중이에요.",
  down: "혈당이 계속 낮아지고 있어요.",
  flat: "",
};

/** 홈 카드의 덕이 한마디 */
export function careLine(senior, alert) {
  if (alert) return "도움이 필요한 상황일 수 있어요. 바로 전화해 보세요.";
  if (senior.readings === null) return "혈당과 일정은 서버가 준비되면 보여 드릴게요.";
  const { status, last } = careStatus(senior);
  if (!last) {
    return senior.sensor_connected === false ? "측정기를 연결하면 혈당을 볼 수 있어요." : "오늘은 아직 혈당 기록이 없어요.";
  }
  const flow = FLOW[trendOf(senior.readings)] ?? "";
  if (status === "ok") return `목표 범위에서 안정적이에요. ${flow}`.trim();
  if (levelOf(last.value).key.toLowerCase().includes("low")) {
    return `${flow || "혈당이 낮아요."} 전화로 간식을 드셨는지 확인해 보세요.`;
  }
  return `혈당이 목표보다 높아요. ${flow}`.trim();
}
