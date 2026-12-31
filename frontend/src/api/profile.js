import { careBase } from "./care.js";
import { request } from "./client.js";

/* 내 정보 · 건강 정보 · 알림 설정. [서버 준비 필요] (지금 서버에는 내 정보 보기 GET /api/auth/me/ 만 있어요) */

/**
 * 개인정보 → { username, name, phone, email, birth_date, address: { postcode, road, detail } | null }
 * 보호자 본인은 birth_date와 address가 없어요. linkId가 있으면 돌보는 분의 개인정보예요 (주보호자만).
 * 주소는 119 신고 때 위치로 쓰려고 받아요.
 */
const profilePath = (linkId) => (linkId ? `${careBase(linkId)}/profile/` : "/api/auth/profile/");
export const fetchProfile = (linkId) => request(profilePath(linkId));
/** 바뀐 칸만 보내도 돼요 → 저장된 개인정보 */
export const saveProfile = (change, linkId) => request(profilePath(linkId), { method: "PATCH", body: change });

export const changePassword = (current, password) =>
  request("/api/auth/password-change/", { method: "POST", body: { current_password: current, password } });

export const withdraw = (password) => request("/api/auth/withdraw/", { method: "POST", body: { password } });

/**
 * 건강 정보 → { gender, age, height_cm, weight_kg, diabetes_type, very_low, target_low, target_high, very_high }
 * 아직 적지 않았으면 null. age는 서버가 생년월일(개인정보)로 계산해서 줘요 (보내지 않아요).
 * 본인 주소가 /api/health-info/인 것은 /api/health/를 서버 상태 확인이 이미 쓰고 있어서예요.
 */
const healthPath = (linkId) => (linkId ? `${careBase(linkId)}/health/` : "/api/health-info/");
export const fetchHealth = (linkId) => request(healthPath(linkId));
export const saveHealth = (health, linkId) =>
  request(healthPath(linkId), { method: "PUT", body: { ...health, age: undefined } });

/** 알림 설정 → { all_off, night_off }. 위급 알림은 설정과 상관없이 울려요 */
export const fetchAlertSettings = () => request("/api/settings/alerts/");
export const saveAlertSettings = (change) => request("/api/settings/alerts/", { method: "PATCH", body: change });
