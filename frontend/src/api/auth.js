import { request } from "./client.js";

// ── 지금 서버에 있는 API ──
export const fetchMe = () => request("/api/auth/me/");
export const login = (username, password) =>
  request("/api/auth/login/", { method: "POST", body: { username, password } });
export const logout = () => request("/api/auth/logout/", { method: "POST" });

// ── 아직 서버에 없는 API (frontend/README.md "서버에 필요한 API" 참고) ──
// 서버가 생기기 전에는 `npm run dev:mock`으로 가짜 서버(src/api/mock.js)에 붙여서 화면을 확인해요.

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

/** 사용자(당사자)의 보호자 연결 코드 → { code, expires_at } */
export const fetchLinkCode = () => request("/api/links/code/");
export const renewLinkCode = () => request("/api/links/code/", { method: "POST" });

/** 보호자가 코드로 사용자와 연결 → { senior: { name } } */
export const linkSenior = (code) => request("/api/links/", { method: "POST", body: { code } });
