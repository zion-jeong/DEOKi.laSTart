/*
 * 돌보는 분 한 명의 상태 → 색 점과 짧은 말 (화면과 분리된 순수 함수)
 * senior.readings가 null이면 서버가 아직 혈당을 주지 않는 상태예요. 값을 지어내지 않아요.
 */
import { isEmergency } from "../../hooks/useAlertWatch.js";
import { dailyPoints } from "../senior/dailyReport.js";
import { trendOf } from "../senior/glucoseText.js";
import { careLevelOf } from "./level.js";

/** 위급 알림이 이 분의 것인지. 서버가 누구인지 안 알려주면 돌보는 분이 한 명일 때만 이어요 */
export const alertOf = (alerts, senior, count) =>
  alerts.find((a) => isEmergency(a) && (a.senior ? a.senior.link_id === senior.link_id : count === 1));

/** 덕이가 스스로 119에 신고한 알림인지 (서버가 접수됐다고 알려 준 것만) */
export const autoReported = (alert) => alert.report?.status === "sent";

export const emergencyName = (alert) => (alert.alert_type === "sos" ? "119 버튼 누름" : "위급 알림");

/** → { status: 점 색, text, last: 마지막 기록 | null } */
export function careStatus(senior, alert) {
  const last = dailyPoints(senior.readings ?? []).at(-1) ?? null;
  const level = last && careLevelOf(last.value);
  const glucose = level && `${last.value} ${level.label}`;
  if (alert) return { status: "danger", text: [glucose, emergencyName(alert)].filter(Boolean).join(" · "), last };
  if (senior.readings === null) return { status: undefined, text: senior.relation, last };
  if (!last) return { status: "none", text: senior.sensor_connected === false ? "측정기 연결 안 됨" : "기록 없음", last };
  return { status: level.status, text: glucose, last };
}

const ORDER = { danger: 1, warn: 2, ok: 3 };

/** 급한 분부터: 위급 알림 → 위험 → 주의 → 정상 → 기록 없음. 같으면 원래 순서 */
export function byUrgency(seniors, alerts) {
  const rank = (s) => {
    const alert = alertOf(alerts, s, seniors.length);
    return alert ? 0 : (ORDER[careStatus(s).status] ?? 4);
  };
  return seniors.map((s) => [rank(s), s]).sort((a, b) => a[0] - b[0]).map(([, s]) => s);
}

const FLOW = {
  up: "지금 오르는 중이에요.",
  down: "지금 내려가는 중이에요.",
  flat: "",
};

/** 홈 카드의 덕이 한마디 */
export function careLine(senior, alert) {
  if (alert) return "도움이 필요한 상황일 수 있어요. 바로 전화해 보세요.";
  if (senior.readings === null) return "혈당과 일정은 서버가 준비되면 보여 드릴게요.";
  const { status, last } = careStatus(senior);
  if (last && senior.sensor_connected === false) return "혈당측정기가 연결되지 않았어요.\n직접 입력한 기록만 보여 드려요.";
  if (!last) {
    return senior.sensor_connected === false ? "측정기를 연결하면 혈당을 볼 수 있어요." : "오늘은 아직 혈당 기록이 없어요.";
  }
  const flow = FLOW[trendOf(senior.readings)] ?? "";
  if (status === "ok") return `목표 범위에서 안정적이에요.\n${flow}`.trim();
  if (last.value < 70) return "혈당이 낮게 측정됐어요.\n지금 상태를 확인해 주세요.";
  return `혈당이 목표보다 높아요.\n${flow}`.trim();
}
