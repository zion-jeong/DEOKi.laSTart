import { careBase } from "./care.js";
import { request } from "./client.js";

/* 내 정보 · 건강 정보 · 알림 설정. [서버 준비 필요] (지금 서버에는 내 정보 보기 GET /api/auth/me/ 만 있어요) */

/** → { username, name, phone, email } */
export const fetchProfile = () => request("/api/auth/profile/");
export const saveProfile = (profile) => request("/api/auth/profile/", { method: "PATCH", body: profile });

export const changePassword = (current, password) =>
  request("/api/auth/password-change/", { method: "POST", body: { current_password: current, password } });

export const withdraw = (password) => request("/api/auth/withdraw/", { method: "POST", body: { password } });

/**
 * 건강 정보 → { gender, birth_date, age, height_cm, weight_kg, diabetes_type, very_low, target_low, target_high, very_high }
 * 아직 적지 않았으면 null. age는 서버가 birth_date로 계산해서 줘요 (보내지 않아요).
 * 본인 주소가 /api/health-info/인 것은 /api/health/를 서버 상태 확인이 이미 쓰고 있어서예요.
 */
const healthPath = (linkId) => (linkId ? `${careBase(linkId)}/health/` : "/api/health-info/");
export const fetchHealth = (linkId) => request(healthPath(linkId));
export const saveHealth = (health, linkId) =>
  request(healthPath(linkId), { method: "PUT", body: { ...health, age: undefined } });

/** 알림 설정 → { all_off, night_off }. 위급 알림은 설정과 상관없이 울려요 */
export const fetchAlertSettings = () => request("/api/settings/alerts/");
export const saveAlertSettings = (change) => request("/api/settings/alerts/", { method: "PATCH", body: change });
