import { request } from "./client.js";

/**
 * 내 알림 최근 100건(최신순) → { alerts, unread_count }
 * 한 줄: { alert_id, alert_type, message, sent_at, confirmed_at, event_id, reading_id }
 * alert_type: emergency(위급) · sos · sos_canceled(SOS 취소) · glucose(혈당) · no_record(미측정) · link_request(연결 요청)
 */
export const fetchAlerts = () => request("/api/alerts/");

/** 알림 확인 → { alert } */
export const confirmAlert = (alertId) => request(`/api/alerts/${alertId}/confirm/`, { method: "POST" });

/** 사용자가 SOS 보내기 → { event_id, guardian_count } (보호자가 없어도 기록은 남아요) */
export const sendSos = () => request("/api/events/sos/", { method: "POST" });

/** 보낸 SOS 취소 → { guardian_count } */
export const cancelSos = (eventId) => request(`/api/events/${eventId}/cancel/`, { method: "POST" });
