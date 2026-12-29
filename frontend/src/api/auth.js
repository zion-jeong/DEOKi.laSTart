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

/** 사용자의 보호자연결코드 → { code } (숫자 6자리. 지금 서버는 아직 10자리를 줘요, 만료 없음) */
export const fetchLinkCode = () => request("/api/links/code/");

/** 연결 코드 재발급 → { code } (이전 코드로는 새 요청 불가. 연결된 보호자 · 대기 요청은 그대로) */
export const reissueLinkCode = () => request("/api/links/code/", { method: "POST" });

/**
 * 내 보호자 연결 목록 (승인 대기 포함)
 * 사용자 → { guardians: [...] }, 보호자 → { seniors: [...] }
 * 한 줄: { link_id, name(상대방 이름), relation, level: "primary" | "general" | null, approved, linked_at }
 */
export const fetchLinks = () => request("/api/links/");

/** 보호자가 사용자 이름 · 코드 · 관계로 연결을 요청 → { link } (사용자가 승인해야 연결돼요) */
export const requestLink = (seniorName, code, relation) =>
  request("/api/links/", { method: "POST", body: { senior_name: seniorName, code, relation } });

/** 사용자가 요청을 승인 → { link } (처음 승인한 보호자가 주보호자) */
export const approveLink = (linkId) => request(`/api/links/${linkId}/approve/`, { method: "POST" });

/** 사용자가 주보호자를 바꿈 → { link } */
export const makePrimaryLink = (linkId) => request(`/api/links/${linkId}/primary/`, { method: "POST" });

/** 거절(사용자) · 요청 취소(보호자) · 연결 해제(둘 다) */
export const removeLink = (linkId) => request(`/api/links/${linkId}/`, { method: "DELETE" });
