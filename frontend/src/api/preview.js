/*
 * 확인용 빌드(npm run build:preview)에서만 쓰는 예시 데이터예요.
 * 서버 없이 휴대폰에서 화면 흐름과 디자인을 확인할 때 써요. 보통 빌드(npm run build)에는 들어가지 않아요.
 * 값은 모두 지어낸 것이고, 화면을 새로 열면 처음으로 돌아가요.
 */
import { ageOf } from "../pages/age.js";
import { clockText, dateKeyOf, shiftDay, todayKey } from "../pages/senior/dailyReport.js";
import { ApiError } from "./client.js";

const MIN = 60 * 1000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const KST = 9 * HOUR;
const OPENED = Date.now();
const iso = (t) => new Date(t).toISOString();

const PEOPLE = {
  1: { link_id: 1, name: "김영희", relation: "할머니", level: "primary", phone: "010-1111-2222", birth_date: "1942-04-02", now: 128, base: 98 },
  2: { link_id: 2, name: "박순자", relation: "어머니", level: "general", phone: "010-3333-4444", birth_date: "1948-03-15", now: 52, base: 92 },
  3: { link_id: 3, name: "이말순", relation: "이모", level: "primary", phone: "010-5555-6666", birth_date: "1955-09-21", now: 245, base: 125 },
};

/**
 * 확인용 상황. PreviewPanel에서 바꿔요
 * sensor: 측정기 연결됨 / waiting: 연결했지만 첫 혈당이 아직 안 옴 / manual: 측정기가 없을 때 직접 입력한 기록이 있음
 */
export const scene = { role: null, sensor: true, links: true, alert: null };

const CODE_MS = 3 * MIN; // 연결 코드를 쓸 수 있는 시간

const sensorSample = (waiting = false) => ({
  sensor_name: "케어센스 에어",
  serial_no: "PREVIEW",
  connected_on: shiftDay(todayKey(), waiting ? 0 : -10),
  wear_days: 15,
  connected: true,
  last_received_at: waiting ? null : iso(OPENED - 2 * MIN),
});

let memory;
const linkCode = () => ({ code: memory.code, expires_in: Math.ceil((memory.codeUntil - Date.now()) / 1000) });
const newLinkCode = () => {
  memory.code = String(1e5 + Math.floor(Math.random() * 9e5));
  memory.codeUntil = Date.now() + CODE_MS;
  return linkCode();
};
export function resetPreview(change) {
  Object.assign(scene, { waiting: false, manual: true }, change);
  memory = {
    name: scene.role === "guardian" ? "김철수" : "김영희",
    code: "482019",
    codeUntil: Date.now() + CODE_MS,
    guardians: scene.links
      ? [
          { link_id: 11, name: "김민지", relation: "딸", level: "primary", approved: true },
          { link_id: 12, name: "김민수", relation: "아들", level: "general", approved: true },
        ]
      : [],
    seniors: scene.links
      ? Object.values(PEOPLE).map(({ link_id, name, relation, level }) => ({ link_id, name, relation, level, approved: true }))
      : [],
    manual: [],
    removed: new Set(),
    schedules: baseSchedules(),
    done: new Set(
      baseSchedules()
        .slice(0, 2)
        .filter((s) => s.time < clockText(OPENED))
        .map((s) => `${s.schedule_id}:${todayKey()}`),
    ),
    alerts: baseAlerts(),
    alertSettings: { all_off: false, night_off: false },
    careAlerts: { mine: { glucose: true, hospital: true, missed: true }, senior: { schedule: true, measure: false } },
    robot: scene.sensor ? { connected: true, battery: 82, volume: 60 } : null,
    sensor: scene.sensor ? sensorSample(scene.waiting) : null,
    health: {
      gender: "female",
      height_cm: 158,
      weight_kg: 56,
      diabetes_type: "type2",
      very_high: 250,
      target_high: 180,
      target_low: 70,
      very_low: 54,
    },
    profile:
      scene.role === "guardian"
        ? { phone: "010-9876-1234", email: "" }
        : { phone: "010-1111-2222", email: "", birth_date: "1948-03-15", address: { postcode: "03932", road: "서울 마포구 월드컵로 12", detail: "101동 1001호" } },
    sos: null,
    chat: [],
  };
}

function baseSchedules() {
  const daily = (id, kind, title, time) => ({ schedule_id: id, kind, title, memo: "", time, date: null, repeat: "daily", weekdays: [] });
  const once = (id, kind, title, time, days) => ({
    ...daily(id, kind, title, time),
    date: shiftDay(todayKey(), days),
    repeat: "none",
  });
  return [
    daily(1, "medicine", "아침 약", "08:00"),
    daily(2, "glucose", "혈당 측정", "08:10"),
    daily(3, "meal", "점심 식사", "12:00"),
    daily(4, "medicine", "점심 약", "12:30"),
    daily(5, "medicine", "저녁 약", "18:00"),
    { ...daily(6, "exercise", "가벼운 체조", "16:00"), repeat: "weekly", weekdays: [1, 3, 5] },
    once(7, "hospital", "내과 진료", "14:30", 2),
    once(8, "walk", "공원 산책", "15:00", 4),
    once(9, "hospital", "정기 검진", "10:00", -9),
  ];
}

function baseAlerts() {
  const at = (hours) => iso(OPENED - hours * HOUR);
  const row = (id, type, message, hours, read, more) => ({
    alert_id: id,
    alert_type: type,
    message,
    sent_at: at(hours),
    confirmed_at: read ? at(hours - 0.1) : null,
    event_id: null,
    reading_id: null,
    ...more,
  });
  const who = (id) => ({ senior: PEOPLE[id] });
  if (scene.role === "guardian") {
    const urgent = {
      fall: row(101, "emergency", "박순자님이 넘어졌어요", 0.02, false, {
        ...who(2),
        event_id: 501,
        place: "거실",
        source: "덕이 카메라",
        state: "넘어짐 감지 · 움직임 없음",
        glucose: 52,
        report: { status: "sent", at: at(0.02) },
      }),
      // 주보호자로 돌보는 분
      fallPrimary: row(113, "emergency", "김영희님이 넘어졌어요", 0.02, false, {
        ...who(1),
        event_id: 503,
        place: "거실",
        source: "덕이 카메라",
        state: "넘어짐 감지 · 움직임 없음",
        glucose: 128,
        report: { status: "sent", at: at(0.02) },
      }),
      sos: row(102, "sos", "김영희님이 응급 119를 눌렀어요", 0.03, false, {
        ...who(1),
        event_id: 502,
        place: "거실",
        glucose: 128,
        report: { status: "sent", at: at(0.03) },
      }),
      sosFailed: row(102, "sos", "김영희님이 응급 119를 눌렀어요", 0.03, false, {
        ...who(1),
        event_id: 502,
        place: "거실",
        glucose: 128,
        report: { status: "failed", at: at(0.03) },
      }),
      sos119: row(102, "sos", "김영희님이 응급 119를 눌렀어요", 0.05, false, {
        ...who(1),
        event_id: 502,
        glucose: 128,
        logs: [{ kind: "reported_119", text: "보호자 이수진님이 119에 신고했어요", at: at(0.02) }],
      }),
      sosCanceled: row(102, "sos", "김영희님이 응급 119를 눌렀어요", 0.05, false, {
        ...who(1),
        event_id: 502,
        place: "거실",
        glucose: 128,
        report: { status: "sent", at: at(0.05) },
        logs: [{ kind: "canceled", by: "user", text: '김영희님이 "신고 취소"를 눌러 취소했어요', at: at(0.03) }],
      }),
      sosCanceledOther: row(102, "sos", "김영희님이 응급 119를 눌렀어요", 0.05, false, {
        ...who(1),
        event_id: 502,
        place: "거실",
        glucose: 128,
        report: { status: "sent", at: at(0.05) },
        logs: [{ kind: "canceled", by: "guardian", name: "김민수", text: "김민수님이 통화 후 대신 신고를 취소했어요", at: at(0.03) }],
      }),
    }[scene.alert];
    if (!scene.links) return [];
    return [
      ...(urgent ? [urgent] : []),
      row(103, "glucose_low", "혈당 52 낮음", 0.03, false, { ...who(2), glucose: 52, source: "연속혈당측정기" }),
      row(104, "glucose", "혈당 245 높음", 1.5, false, { ...who(3), glucose: 245, source: "연속혈당측정기" }),
      row(105, "schedule", "아침 약을 놓쳤어요", 3, true, who(2)),
      row(108, "done", "점심 약 먹음", 4, true, who(1)),
      row(106, "device", "혈당측정기 교체 5일 전", 26, true, { ...who(1), source: "기기" }),
      row(107, "sos_canceled", "응급 신고 취소", 28, true, who(3)),
    ];
  }
  const popup = {
    fall: row(111, "auto_report", "넘어짐을 감지해 119에 신고했어요", 0.01, false, { event_id: 700, report: { status: "sent", at: at(0.01) } }),
    low: row(112, "glucose_low", "혈당이 너무 낮아요", 0.01, false),
  }[scene.alert];
  return [
    ...(popup ? [popup] : []),
    ...(scene.links ? [row(113, "link_request", "김민수님이 보호자로 연결됐어요", 1, false)] : []),
    row(114, "schedule", "점심 약 드실 시간이에요", 2, false),
    row(115, "done", "아침 약 완료", 6, true),
    row(116, "glucose", "혈당 192 · 높음", 27, true),
  ];
}

/** 같은 시각이면 늘 같은 값이 나오는 하루 혈당 곡선. 마지막 2시간은 정해 둔 지금 값으로 이어져요 */
function valueAt(person, t) {
  const kst = new Date(t + KST);
  const hour = kst.getUTCHours() + kst.getUTCMinutes() / 60;
  const day = Math.floor((t + KST) / DAY);
  const wave = (n) => Math.sin(day * 12.9898 * n + person.link_id * 78.233);
  const bump = (at, size) => (hour < at ? 0 : size * ((hour - at) / 0.9) * Math.exp(1 - (hour - at) / 0.9));
  let value =
    person.base +
    bump(8 + wave(1) * 0.4, 62 + wave(2) * 28) +
    bump(12.5 + wave(3) * 0.4, 78 + wave(4) * 38) +
    bump(18.4 + wave(5) * 0.4, 70 + wave(6) * 42) +
    Math.sin(hour * 2.1 + day) * 5 +
    (hour > 2 && hour < 5 && wave(7) > 0.75 ? -34 : 0);
  const left = (OPENED - t) / (2 * HOUR);
  const now = person.link_id === 1 && scene.role === "senior" ? 109 : person.now;
  if (left < 1) value = value * left + now * (1 - left);
  return Math.round(Math.min(330, Math.max(45, value)));
}

const JOURNAL = [
  [0.4, "patrol", "거실을 둘러봤어요. 이상 없어요"],
  [2, "medicine", "점심 약 드실 시간이라고 알려 드렸어요"],
  [3, "missed", "아침 약을 놓치신 것 같아 다시 알려 드렸어요"],
  [5, "glucose", "혈당 재실 시간이라고 알려 드렸어요"],
  [25, "summary", "하루 동안 있었던 일을 정리했어요"],
  [27, "walk", "산책 가실 시간이라고 알려 드렸어요"],
  [30, "medicine", "저녁 약 드실 시간이라고 알려 드렸어요"],
];
/** 두 쪽으로 나눠서 줘요 (더 보기 확인용) */
function journal(before) {
  const rows = JOURNAL.map(([hours, kind, text], i) => ({ log_id: i + 1, kind, text, at: iso(OPENED - hours * HOUR) }));
  return before ? { items: rows.slice(4), next_cursor: null } : { items: rows.slice(0, 4), next_cursor: "4" };
}

function readings(person, query) {
  const end = Math.min(query.get("end") ? Date.parse(query.get("end")) : OPENED + 1, OPENED + 1);
  const start = query.get("start") ? Date.parse(query.get("start")) : end - 2 * DAY;
  const limit = Number(query.get("limit") ?? 288);
  const own = person.link_id === 1;
  const list = [];
  if ((scene.sensor && !scene.waiting) || !own) {
    const step = 5 * MIN;
    for (let t = OPENED - Math.ceil(Math.max(0, OPENED - end + 1) / step) * step; t >= start && list.length <= limit; t -= step) {
      if (t < end) list.push({ value_mg_dl: valueAt(person, t), measured_at: iso(t), reading_source: "cgm", glucose_level: "ok" });
    }
  } else if (!scene.sensor && scene.links && scene.manual) {
    for (let day = todayKey(); Date.parse(day) > start - DAY; day = shiftDay(day, -1)) {
      for (const hour of [21, 18.5, 14, 11.5, 7.5]) {
        const t = Date.parse(day) - KST + hour * HOUR;
        const id = Math.round(t / MIN);
        if (t >= start && t < end && !memory.removed.has(id)) {
          list.push({ reading_id: id, value_mg_dl: valueAt(person, t), measured_at: iso(t), reading_source: "manual", glucose_level: "ok" });
        }
      }
    }
  }
  if (own) list.push(...memory.manual.filter((r) => Date.parse(r.measured_at) >= start && Date.parse(r.measured_at) < end));
  list.sort((a, b) => b.measured_at.localeCompare(a.measured_at));
  return { readings: list.slice(0, limit), has_more: list.length > limit };
}

function schedules(from, to) {
  const list = [];
  for (let key = from; key <= to; key = shiftDay(key, 1)) {
    const weekday = new Date(key).getUTCDay();
    for (const s of memory.schedules) {
      const on = s.repeat === "daily" || (s.repeat === "weekly" && s.weekdays.includes(weekday)) || s.date === key;
      if (on) list.push({ ...s, date: key, done: key < todayKey() || memory.done.has(`${s.schedule_id}:${key}`) });
    }
  }
  return { schedules: list };
}

const me = () => {
  if (!scene.role) throw new ApiError("로그인이 필요해요.", 401);
  const linked = memory.seniors.filter((s) => s.approved);
  const base = {
    name: memory.name,
    username: scene.role === "guardian" ? "guardian" : "user",
    role: scene.role,
    unread_alerts: memory.alerts.filter((a) => !a.confirmed_at).length,
  };
  return scene.role === "senior"
    ? {
        ...base,
        guardian_count: memory.guardians.filter((g) => g.approved).length,
        waiting_count: memory.guardians.filter((g) => !g.approved).length,
      }
    : { ...base, linked_senior: linked[0] ?? null, waiting_count: memory.seniors.length - linked.length };
};

const profileOf = (id) => {
  const { name, birth_date, phone, address = { postcode: "03932", road: "서울 마포구 월드컵로 12", detail: "101동 1001호" } } = PEOPLE[id];
  return { name, birth_date, phone, address };
};

const notFound = () => {
  throw new ApiError("확인용 앱에는 없는 기능이에요.", 404);
};

// [방법, 주소 모양, 답]. 주소의 (…)는 답 함수의 args로 들어가요
const ROUTES = [
  ["GET", "/api/auth/me/", me],
  [
    "POST",
    "/api/auth/login/",
    ({ body }) => {
      const role = { user: "senior", guardian: "guardian" }[body.username.toLowerCase()];
      if (!role) throw new ApiError("확인용 앱이에요. 아이디에 user(사용자) 또는 guardian(보호자)을 적어 주세요.", 401);
      resetPreview({ role });
      return me();
    },
  ],
  ["POST", "/api/auth/(?:logout|withdraw)/", () => ((scene.role = null), {})],
  [
    "POST",
    "/api/auth/signup/",
    ({ body }) => {
      resetPreview({ role: body.role, sensor: false, links: false, alert: null });
      memory.name = body.name;
      memory.profile = { phone: body.phone, email: body.email };
      memory.profile = { phone: body.phone, email: body.email, birth_date: body.birth_date, address: null };
      memory.health = null;
      return me();
    },
  ],
  ["GET", "/api/auth/username-check/", ({ query }) => ({ available: !["user", "guardian"].includes(query.get("username")) })],
  [
    "POST",
    "/api/auth/find-username/",
    ({ body }) => ({ name: body.name, masked_username: "us**", joined_at: iso(OPENED - 30 * DAY), role: "senior" }),
  ],
  ["POST", "/api/auth/password-reset/verify/", () => ({ token: "preview" })],
  ["POST", "/api/auth/(?:password-reset|password-change)/", () => ({})],
  ["GET", "/api/auth/profile/", () => ({ username: me().username, name: memory.name, ...memory.profile })],
  [
    "PATCH",
    "/api/auth/profile/",
    ({ body }) => {
      Object.assign(memory.profile, body);
      memory.name = body.name ?? memory.name;
      return { username: me().username, name: memory.name, ...memory.profile };
    },
  ],

  ["GET", "/api/links/code/", () => (Date.now() < memory.codeUntil ? linkCode() : newLinkCode())],
  ["POST", "/api/links/code/", () => newLinkCode()],
  ["GET", "/api/links/", () => (scene.role === "senior" ? { guardians: memory.guardians } : { seniors: memory.seniors })],
  [
    "POST",
    "/api/links/",
    () => {
      const link = { link_id: 90 + memory.seniors.length, name: "김영희", relation: "", level: "primary", approved: true };
      PEOPLE[link.link_id] = { ...PEOPLE[1], ...link, phone: "010-7777-8888", now: 118 };
      memory.seniors.push(link);
      return { link };
    },
  ],
  [
    "PATCH",
    "/api/links/(\\d+)/",
    ({ args: [id], body }) => {
      const link = memory.seniors.find((s) => s.link_id === id);
      Object.assign(link, body);
      return { link };
    },
  ],
  [
    "POST",
    "/api/links/(\\d+)/approve/",
    ({ args: [id] }) => {
      const link = memory.guardians.find((g) => g.link_id === id);
      link.level = memory.guardians.some((g) => g.level === "primary") ? "general" : "primary";
      link.approved = true;
      return { link };
    },
  ],
  [
    "POST",
    "/api/links/(\\d+)/primary/",
    ({ args: [id] }) => {
      memory.guardians.filter((g) => g.approved).forEach((g) => (g.level = g.link_id === id ? "primary" : "general"));
      return {};
    },
  ],
  [
    "DELETE",
    "/api/links/(\\d+)/",
    ({ args: [id] }) => {
      memory.guardians = memory.guardians.filter((g) => g.link_id !== id);
      memory.seniors = memory.seniors.filter((s) => s.link_id !== id);
      const left = memory.guardians.filter((g) => g.approved);
      if (left.length > 0 && !left.some((g) => g.level === "primary")) left[0].level = "primary";
      return {};
    },
  ],

  [
    "GET",
    "/api/care/",
    () => ({
      seniors: memory.seniors
        .filter((s) => s.approved)
        .map((s) => ({
          ...PEOPLE[s.link_id],
          age: ageOf(PEOPLE[s.link_id].birth_date),
          ...s,
          readings: readings(PEOPLE[s.link_id], new URLSearchParams()).readings.filter((r) => dateKeyOf(r.measured_at) === todayKey()),
          schedules: schedules(todayKey(), shiftDay(todayKey(), 6)).schedules,
          robot_connected: s.link_id === 1 ? Boolean(memory.robot) : s.link_id !== 3,
          sensor_connected: s.link_id !== 1 || scene.sensor,
        })),
    }),
  ],
  [
    "GET",
    "/api/care/(\\d+)/guardians/",
    () => ({
      guardians: [
        { link_id: 13, name: "김철수", relation: "손자", level: "primary", is_me: true },
        { link_id: 11, name: "김민수", relation: "아들", level: "general", is_me: false },
        { link_id: 12, name: "이수진", relation: "며느리", level: "general", is_me: false },
      ],
    }),
  ],
  [
    "POST",
    "/api/care/(\\d+)/hand-over/",
    ({ args: [id] }) => {
      memory.seniors.find((s) => s.link_id === id).level = "general";
      return {};
    },
  ],
  ["GET", "/api/care/(\\d+)/alert-settings/", () => memory.careAlerts],
  ["PATCH", "/api/care/(\\d+)/alert-settings/", ({ body }) => Object.assign(memory.careAlerts, body)],

  // 아래는 본인(/api)과 보호자(/api/care/번호)가 같은 모양
  ["GET", "/api(?:/care/(\\d+))?/glucose/readings/", ({ args: [id = 1], query }) => readings(PEOPLE[id], query)],
  [
    "POST",
    "/api/glucose/readings/",
    ({ body }) => {
      const saved = { ...body, reading_id: Date.now(), reading_source: "manual", glucose_level: "ok" };
      memory.manual.push(saved);
      return saved;
    },
  ],
  [
    "PATCH",
    "/api/glucose/readings/(\\d+)/",
    ({ args: [id], body }) => {
      memory.removed.add(id);
      memory.manual = memory.manual.filter((r) => r.reading_id !== id);
      const saved = { ...body, reading_id: id, reading_source: "manual", glucose_level: "ok" };
      memory.manual.push(saved);
      return saved;
    },
  ],
  [
    "DELETE",
    "/api/glucose/readings/(\\d+)/",
    ({ args: [id] }) => {
      memory.removed.add(id);
      memory.manual = memory.manual.filter((r) => r.reading_id !== id);
      return {};
    },
  ],
  ["GET", "/api(?:/care/(\\d+))?/cgm/sensor/", ({ args: [id = 1] }) => (id === 1 ? memory.sensor : sensorSample())],
  ["POST", "/api/cgm/sensor/", () => (resetPreview({ sensor: true }), memory.sensor)],
  ["PATCH", "/api(?:/care/(\\d+))?/cgm/sensor/", ({ body }) => (memory.sensor = { ...memory.sensor, ...body })],
  ["GET", "/api(?:/care/(\\d+))?/robot/", () => memory.robot],
  ["PATCH", "/api(?:/care/(\\d+))?/robot/", ({ body }) => Object.assign(memory.robot, body)],
  ["POST", "/api/robot/(?:reconnect/)?", () => (memory.robot = { connected: true, battery: 82, volume: 60 })],
  ["GET", "/api/health-info/", () => memory.health && { ...memory.health, age: ageOf(memory.profile.birth_date) }],
  ["PUT", "/api/health-info/", ({ body }) => (memory.health = body)],
  ["GET", "/api/care/(\\d+)/health/", ({ args: [id] }) => ({ ...memory.health, age: ageOf(PEOPLE[id].birth_date) })],
  ["GET", "/api/care/(\\d+)/profile/", ({ args: [id] }) => profileOf(id)],
  [
    "PATCH",
    "/api/care/(\\d+)/profile/",
    ({ args: [id], body }) => {
      Object.assign(PEOPLE[id], body);
      memory.seniors.find((s) => s.link_id === id).name = body.name;
      return profileOf(id);
    },
  ],
  ["PUT", "/api/care/(\\d+)/health/", ({ body }) => (memory.health = { ...memory.health, ...body })],
  ["GET", "/api/care/(\\d+)/journal/", ({ query }) => journal(query.get("before"))],
  ["GET", "/api/chat/", () => ({ messages: memory.chat, next_cursor: null })],
  // 확인용 앱에는 답하는 서버가 없어서, 예시라고 밝힌 답만 보여줘요
  [
    "POST",
    "/api/chat/",
    ({ body }) => {
      const text = "확인용 앱의 예시 답이에요.\n실제 답은 서버가 준비되면 나와요.";
      const reply = { message_id: Date.now(), role: "deoki", text, at: iso(Date.now()) };
      memory.chat.push({ message_id: reply.message_id - 1, role: "me", text: body.message, at: reply.at }, reply);
      return { reply };
    },
  ],

  ["GET", "/api(?:/care/(\\d+))?/schedules/", ({ query }) => schedules(query.get("from"), query.get("to"))],
  [
    "POST",
    "/api(?:/care/(\\d+))?/schedules/",
    ({ body }) => {
      memory.schedules.push({ ...body, schedule_id: Date.now() });
      return body;
    },
  ],
  [
    "PATCH",
    "/api(?:/care/(\\d+))?/schedules/(\\d+)/",
    ({ args: [, id], body }) => Object.assign(memory.schedules.find((s) => s.schedule_id === id) ?? notFound(), body),
  ],
  [
    "DELETE",
    "/api(?:/care/(\\d+))?/schedules/(\\d+)/",
    ({ args: [, id] }) => {
      memory.schedules = memory.schedules.filter((s) => s.schedule_id !== id);
      return {};
    },
  ],
  [
    "POST",
    "/api/schedules/(\\d+)/done/",
    ({ args: [id], body }) => {
      memory.done[body.done ? "add" : "delete"](`${id}:${body.date}`);
      return {};
    },
  ],

  ["GET", "/api/settings/alerts/", () => memory.alertSettings],
  ["PATCH", "/api/settings/alerts/", ({ body }) => Object.assign(memory.alertSettings, body)],
  [
    "GET",
    "/api/alerts/",
    () => ({ alerts: [...memory.alerts], unread_count: memory.alerts.filter((a) => !a.confirmed_at).length }),
  ],
  [
    "POST",
    "/api/alerts/(\\d+)/confirm/",
    ({ args: [id] }) => {
      memory.alerts = memory.alerts.map((a) => (a.alert_id === id ? { ...a, confirmed_at: iso(Date.now()) } : a));
      return { alert: memory.alerts.find((a) => a.alert_id === id) };
    },
  ],
  [
    "POST",
    "/api/events/sos/",
    () => {
      memory.sos = Date.now();
      memory.canceled = null;
      return { event_id: 700, guardian_count: memory.guardians.filter((g) => g.approved).length };
    },
  ],
  [
    "GET",
    "/api/events/(\\d+)/",
    ({ args: [id] }) => {
      const started = memory.sos ?? OPENED - MIN;
      const seen = Date.now() - started > 6000 ? iso(started + 6000) : null; // 첫 보호자는 6초 뒤에 확인한 것으로
      if (scene.role !== "guardian") {
        return {
          reported_119: false,
          report: memory.sos ? null : { status: "sent", at: iso(started) },
          canceled: scene.alert === "guardianCanceled" ? { by: "guardian", name: "김민지", at: iso(Date.now()) } : memory.canceled ? { by: "user", name: memory.name, at: memory.canceled } : null,
          guardians: memory.guardians.filter((g) => g.approved).map((g, i) => ({ name: g.name, level: g.level, confirmed_at: i === 0 ? seen : null })),
        };
      }
      const mine = memory.alerts.find((a) => a.event_id === id);
      const primary = mine?.senior?.level === "primary";
      const canceled = mine?.logs?.find((l) => l.kind === "canceled");
      return {
        reported_119: scene.alert === "sos119",
        // 119에 보낸 주소는 주보호자에게만
        report: mine?.report ? { ...mine.report, address: primary ? "서울 마포구 월드컵로 12, 101동 1001호" : null } : null,
        canceled: canceled ? { by: canceled.by, name: canceled.name ?? mine.senior?.name, at: canceled.at, is_me: canceled.name === memory.name } : null,
        guardians: [
          { name: "김철수", level: primary ? "primary" : "general", confirmed_at: mine?.confirmed_at ?? null },
          { name: "김민수", level: primary ? "general" : "primary", confirmed_at: seen },
        ],
      };
    },
  ],
  ["POST", "/api/events/(\\d+)/call-119/", () => ({ guardian_count: 2 })],
  [
    "POST",
    "/api/events/(\\d+)/cancel/",
    ({ args: [id] }) => {
      memory.canceled = iso(Date.now());
      const log = { kind: "canceled", by: "guardian", name: "김철수", text: "김철수님(나)이 통화 후 대신 신고를 취소했어요", at: iso(Date.now()) };
      memory.alerts = memory.alerts.map((a) => (a.event_id === id ? { ...a, logs: [log] } : a));
      return { guardian_count: 2 };
    },
  ],
];

resetPreview();

/** 서버 대신 답하기 */
export async function answer(path, method, body) {
  await new Promise((done) => setTimeout(done, 250));
  const url = new URL(path, "http://preview");
  for (const [m, pattern, reply] of ROUTES) {
    const found = m === method && url.pathname.match(new RegExp(`^${pattern}$`));
    if (found) {
      const args = found.slice(1).map((v) => (v === undefined ? undefined : Number(v)));
      return structuredClone(reply({ args, query: url.searchParams, body }));
    }
  }
  return notFound();
}
