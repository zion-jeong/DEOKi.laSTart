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
 * 건강 정보 → { gender, height_cm, weight_kg, age, diabetes_type, target_low, target_high }
 * 아직 적지 않았으면 null
 */
export const fetchHealth = (linkId) => request(`${careBase(linkId)}/health/`);
export const saveHealth = (health, linkId) => request(`${careBase(linkId)}/health/`, { method: "PUT", body: health });

/** 알림 설정 → { mute, volume: 0(작게)~2(크게), night_off } */
export const fetchAlertSettings = () => request("/api/settings/alerts/");
export const saveAlertSettings = (change) => request("/api/settings/alerts/", { method: "PATCH", body: change });
