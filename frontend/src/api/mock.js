/*
 * 가짜 서버. `npm run dev:mock`일 때만 쓰여요 (배포 빌드에는 들어가지 않아요).
 * 서버 API가 아직 없는 회원가입 · 찾기 · 보호자 연결 화면을 미리 눌러 보기 위한 것이에요.
 * 개인정보 규칙에 맞게 브라우저(localStorage)에 저장하지 않고 메모리에만 둬요. 새로고침하면 처음으로 돌아가요.
 *
 * 시험 계정 (비밀번호 모두 deoki1234)
 *   사용자 deoki01 (김영희, 연결 코드 482915) / 보호자 cheolsu12 (김철수, 김영희님과 연결됨)
 */
import { ApiError } from "./client.js";

const PASSWORD = "deoki1234";

const users = [
  {
    id: 1,
    username: "deoki01",
    password: PASSWORD,
    role: "senior",
    name: "김영희",
    phone: "010-1234-5678",
    joined_at: "2026-12-16",
    link_code: "482915",
    guardians: [2],
  },
  {
    id: 2,
    username: "cheolsu12",
    password: PASSWORD,
    role: "guardian",
    name: "김철수",
    phone: "010-9876-5432",
    joined_at: "2026-12-16",
    linked_senior: 1,
  },
];

let sessionId = null;
let sensor = null; // 지금 쓰는 혈당측정기 (없으면 null)
const resetTokens = new Map();

const wait = () => new Promise((resolve) => setTimeout(resolve, 150));
const fail = (detail, status = 400) => {
  throw new ApiError(detail, status);
};
const newCode = () => String(Math.floor(100000 + Math.random() * 900000));
const byId = (id) => users.find((u) => u.id === id);
const byUsername = (username) => users.find((u) => u.username === username);

function me() {
  const u = byId(sessionId);
  if (!u) fail("로그인이 필요합니다.", 401);
  const data = { id: u.id, username: u.username, role: u.role, name: u.name };
  if (u.role === "senior") data.guardian_count = u.guardians.length;
  else data.linked_senior = u.linked_senior ? { name: byId(u.linked_senior).name } : null;
  return data;
}

const ROUTES = {
  "GET /api/auth/me/": me,

  "POST /api/auth/login/": ({ username, password }) => {
    const u = byUsername(username);
    if (!u || u.password !== password) fail("아이디 또는 비밀번호가 올바르지 않습니다.", 401);
    sessionId = u.id;
    return me();
  },

  "POST /api/auth/logout/": () => {
    sessionId = null;
    return { detail: "로그아웃했습니다." };
  },

  "GET /api/auth/username-check/": (_, query) => ({ available: !byUsername(query.get("username")) }),

  "POST /api/auth/signup/": (body) => {
    if (byUsername(body.username)) fail("이미 쓰고 있는 아이디예요");
    const u = { ...body, id: users.length + 1, joined_at: new Date().toISOString().slice(0, 10) };
    if (u.role === "senior") Object.assign(u, { link_code: newCode(), guardians: [] });
    else u.linked_senior = null;
    users.push(u);
    sessionId = u.id;
    return me();
  },

  "POST /api/auth/find-username/": ({ name, phone }) => {
    const u = users.find((x) => x.name === name && x.phone === phone);
    if (!u) fail("입력한 정보와 맞는 계정이 없어요", 404);
    const masked = u.username.slice(0, 3) + "*".repeat(Math.max(u.username.length - 3, 1));
    return { name: u.name, masked_username: masked, joined_at: u.joined_at, role: u.role };
  },

  "POST /api/auth/password-reset/verify/": ({ username, name, phone }) => {
    const u = byUsername(username);
    if (!u || u.name !== name || u.phone !== phone) fail("가입할 때 넣은 정보와 달라요");
    const token = crypto.randomUUID();
    resetTokens.set(token, u.id);
    return { token };
  },

  "POST /api/auth/password-reset/": ({ token, password }) => {
    const id = resetTokens.get(token);
    if (!id) fail("시간이 지났어요. 처음부터 다시 해 주세요");
    byId(id).password = password;
    resetTokens.delete(token);
    return { detail: "비밀번호를 바꿨어요." };
  },

  "GET /api/links/code/": () => {
    const u = byId(sessionId);
    return { code: u.link_code, expires_at: new Date(Date.now() + 24 * 3600 * 1000).toISOString() };
  },

  "POST /api/links/code/": () => {
    const u = byId(sessionId);
    u.link_code = newCode();
    return { code: u.link_code, expires_at: new Date(Date.now() + 24 * 3600 * 1000).toISOString() };
  },

  "POST /api/links/": ({ code }) => {
    const me_ = byId(sessionId);
    const senior = users.find((u) => u.role === "senior" && u.link_code === code);
    if (!senior) fail("코드가 맞지 않아요. 사용자 앱에 나온 숫자를 다시 확인해 주세요");
    if (!senior.guardians.includes(me_.id)) {
      if (senior.guardians.length >= 2) fail("이미 보호자 2명이 연결되어 있어요");
      senior.guardians.push(me_.id);
    }
    me_.linked_senior = senior.id;
    return { senior: { name: senior.name } };
  },

  // 혈당측정기를 아직 연결하지 않은 상태: 기록이 없어요
  "GET /api/glucose/readings/": () => ({ readings: [], has_more: false }),

  // 혈당측정기도 아직 없어요 (빈 화면). 화면을 보려면 sensor 값을 바꿔 보세요, 예:
  // { name: "케어센스 에어", attached_on: "2026-12-08", wear_days: 15, connected: true }
  "GET /api/cgm/sensor/": () => sensor,

  "PATCH /api/cgm/sensor/": ({ attached_on }) => {
    if (!sensor) fail("연결된 혈당측정기가 없어요", 404);
    sensor = { ...sensor, attached_on };
    return sensor;
  },
};

export async function mockRequest(path, { method, body }) {
  await wait();
  const url = new URL(path, "http://mock");
  const handler = ROUTES[`${method} ${url.pathname}`];
  if (!handler) fail("가짜 서버에 없는 주소예요: " + url.pathname, 404);
  return structuredClone(handler(body ?? {}, url.searchParams));
}
