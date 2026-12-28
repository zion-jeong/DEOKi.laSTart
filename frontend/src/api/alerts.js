import { request } from "./client.js";

/**
 * 내 알림 최근 100건(최신순) → { alerts, unread_count }
 * 한 줄: { alert_id, alert_type, message, sent_at, confirmed_at, event_id, reading_id }
 * 있으면 더 보여주는 값 [서버 준비 필요]: senior: { name, relation, phone }, place, state, glucose, logs
 * alert_type: emergency(위급) · sos · sos_canceled(SOS 취소) · glucose(혈당) · no_record(미측정) · link_request(연결 요청)
 */
export const fetchAlerts = () => request("/api/alerts/");

/** 알림 확인 → { alert } */
export const confirmAlert = (alertId) => request(`/api/alerts/${alertId}/confirm/`, { method: "POST" });

/** 사용자가 SOS 보내기 → { event_id, guardian_count } (보호자가 없어도 기록은 남아요) */
export const sendSos = () => request("/api/events/sos/", { method: "POST" });

/** 보낸 SOS 취소 → { guardian_count } */
export const cancelSos = (eventId) => request(`/api/events/${eventId}/cancel/`, { method: "POST" });

/**
 * [서버 준비 필요] 보낸 응급 신고의 진행 상황 → { guardians: [{ name, confirmed_at }], reported_119 }
 * reported_119가 true일 때만 화면에 "119에 신고문자가 접수되었습니다"가 나와요.
 */
export const fetchSosProgress = (eventId) => request(`/api/events/${eventId}/`);

/** [서버 준비 필요] 보호자가 119 신고를 눌렀다고 남겨 다른 보호자에게도 보여줘요 */
export const recordCall119 = (eventId) => request(`/api/events/${eventId}/call-119/`, { method: "POST" });
