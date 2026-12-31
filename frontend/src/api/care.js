import { request } from "./client.js";

/*
 * 보호자가 돌보는 분의 정보를 보는 요청. [서버 준비 필요]
 * linkId는 보호자 연결 번호(link_id)예요. 서버가 "승인된 내 연결인지"와 주보호자 권한을 확인해야 해요.
 */

/** 본인 화면이면 /api, 보호자가 보는 화면이면 /api/care/{link_id} */
export const careBase = (linkId) => (linkId ? `/api/care/${linkId}` : "/api");

/**
 * 돌보는 분들 한눈에 보기 → { seniors: [...] }
 * 한 줄: { link_id, name, relation, level, phone, age, readings: [오늘 기록], schedules: [이번 주 일정],
 *         robot_connected, sensor_connected }
 */
export const fetchCareSeniors = () => request("/api/care/");

/** 그 분의 다른 보호자 → { guardians: [{ link_id, name, relation, level, is_me }] } */
export const fetchCareGuardians = (linkId) => request(`/api/care/${linkId}/guardians/`);

/** 덕이 일지 (최신순) → { items: [{ log_id, kind, text, at }], next_cursor }. before에 next_cursor를 넣으면 그 앞을 이어서 줘요 */
export const fetchJournal = (linkId, before) =>
  request(`/api/care/${linkId}/journal/?limit=30${before ? `&before=${encodeURIComponent(before)}` : ""}`);

/** 주보호자를 다른 보호자에게 넘기기 */
export const handOverPrimary = (linkId, guardianLinkId) =>
  request(`/api/care/${linkId}/hand-over/`, { method: "POST", body: { guardian_link_id: guardianLinkId } });

/** 내가 받을 알림과 그 분이 받을 알림 → { mine: {…}, senior: {…} } */
export const fetchCareAlertSettings = (linkId) => request(`/api/care/${linkId}/alert-settings/`);
export const saveCareAlertSettings = (linkId, change) =>
  request(`/api/care/${linkId}/alert-settings/`, { method: "PATCH", body: change });
