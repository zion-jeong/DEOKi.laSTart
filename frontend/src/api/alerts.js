import { request } from "./client.js";

/**
 * 내 알림 최근 100건(최신순) → { alerts, unread_count }
 * 한 줄: { alert_id, alert_type, message, sent_at, confirmed_at, event_id, reading_id }
 * 있으면 더 보여주는 값 [서버 준비 필요]: senior: { name, relation, phone }, place, state, glucose, logs: [{ kind, text, at, by }] (kind가 canceled면 by: "user" | "guardian")
 * report: { status: "pending" | "sent" | "failed", at } 덕이가 응급으로 판단해 서버가 119에 접수한 결과. 사람이 부른 것이면 null
 * alert_type: emergency(위급) · auto_report(사용자에게: 덕이가 신고했어요) · sos(사용자가 응급 119를 누름) · sos_canceled(신고 취소) · glucose(혈당) · no_record(미측정) · link_request(연결 요청)
 */
export const fetchAlerts = () => request("/api/alerts/");

/** 알림 확인 → { alert } */
export const confirmAlert = (alertId) => request(`/api/alerts/${alertId}/confirm/`, { method: "POST" });

/** 사용자가 응급 119 신고하기 → { event_id, guardian_count } (보호자가 없어도 기록은 남아요) */
export const sendSos = () => request("/api/events/sos/", { method: "POST" });

/** 보낸 신고 취소. 덕이가 자동으로 한 신고까지 보호자가 대신 취소할 수 있어요 [서버 준비 필요] → { guardian_count } */
export const cancelSos = (eventId) => request(`/api/events/${eventId}/cancel/`, { method: "POST" });

/**
 * [서버 준비 필요] 보낸 응급 신고의 진행 상황 → { guardians: [{ name, level, confirmed_at }], reported_119, report, canceled: { by, name, at, is_me } | null }
 * 신고한 본인과 승인된 보호자가 봐요. 보호자가 보면 report.address(119에 보낸 주소)가 주보호자에게만 있어요.
 * reported_119가 true일 때만 화면에 "119에 신고문자가 접수되었습니다"가 나와요.
 */
export const fetchSosProgress = (eventId) => request(`/api/events/${eventId}/`);

/** [서버 준비 필요] 보호자가 119 신고를 눌렀다고 남겨 다른 보호자에게도 보여줘요 */
export const recordCall119 = (eventId) => request(`/api/events/${eventId}/call-119/`, { method: "POST" });
