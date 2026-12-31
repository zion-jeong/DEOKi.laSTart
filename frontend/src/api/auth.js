import { request } from "./client.js";

// ── 지금 서버에 있는 API ──
export const fetchMe = () => request("/api/auth/me/");
export const login = (username, password) =>
  request("/api/auth/login/", { method: "POST", body: { username, password } });
export const logout = () => request("/api/auth/logout/", { method: "POST" });

// ── 회원가입 · 찾기 · 보호자 연결 (frontend/README.md "서버 API" 참고) ──

/** 회원가입. role: "senior" | "guardian" */
export const signup = (data) => request("/api/auth/signup/", { method: "POST", body: data });

/** 아이디를 쓸 수 있는지 → { available } */
export const checkUsername = (username) =>
  request(`/api/auth/username-check/?username=${encodeURIComponent(username)}`);

/** 아이디 찾기 → { name, masked_username, joined_at, role } */
export const findUsername = (name, phone) =>
  request("/api/auth/find-username/", { method: "POST", body: { name, phone } });

/** 비밀번호 찾기 2단계: 본인 확인 → { token } */
export const verifyIdentity = (username, name, phone) =>
  request("/api/auth/password-reset/verify/", { method: "POST", body: { username, name, phone } });

/** 비밀번호 찾기 3단계: 새 비밀번호 저장 */
export const resetPassword = (token, password) =>
  request("/api/auth/password-reset/", { method: "POST", body: { token, password } });

/**
 * 사용자의 보호자 연결 코드 → { code, expires_in }. 숫자 6자리, expires_in은 남은 초(처음 180)
 * [서버 준비 필요] 지금 서버는 만료 없는 10자리 { code }만 줘요
 */
export const fetchLinkCode = () => request("/api/links/code/");

/** 연결 코드 재발급 → { code, expires_in } (이전 코드는 못 써요. 연결된 보호자는 그대로) */
export const reissueLinkCode = () => request("/api/links/code/", { method: "POST" });

/**
 * 내 보호자 연결 목록 (승인 대기 포함)
 * 사용자 → { guardians: [...] }, 보호자 → { seniors: [...] }
 * 한 줄: { link_id, name(상대방 이름), relation, level: "primary" | "general" | null, approved, linked_at }
 */
export const fetchLinks = () => request("/api/links/");

/** 보호자가 코드로 연결 → { link } (시간 안의 코드면 approved: true로 바로 연결. 지금 서버는 승인을 기다려요) */
export const requestLink = (code) => request("/api/links/", { method: "POST", body: { code } });

/** [서버 준비 필요] 연결한 뒤 관계(딸 · 아들 …) 저장 → { link } */
export const saveRelation = (linkId, relation) =>
  request(`/api/links/${linkId}/`, { method: "PATCH", body: { relation } });

/** 사용자가 요청을 승인 → { link } (처음 승인한 보호자가 주보호자) */
export const approveLink = (linkId) => request(`/api/links/${linkId}/approve/`, { method: "POST" });

/** 사용자가 주보호자를 바꿈 → { link } */
export const makePrimaryLink = (linkId) => request(`/api/links/${linkId}/primary/`, { method: "POST" });

/** 거절(사용자) · 요청 취소(보호자) · 연결 해제(둘 다) */
export const removeLink = (linkId) => request(`/api/links/${linkId}/`, { method: "DELETE" });
