// `npm run dev:mock`으로 켜면 서버 없이 가짜 서버(mock.js)가 대답해요. 배포 빌드에서는 꺼져 있어요.
const USE_MOCK = import.meta.env.MODE === "mock";

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

// 로그인하면 값이 바뀌므로 저장하지 않고 매번 쿠키에서 읽는다.
function csrfToken() {
  return document.cookie.match(/(?:^|; )csrftoken=([^;]+)/)?.[1] ?? "";
}

/** 서버(Django)에 요청하고 JSON을 돌려준다. 실패하면 화면에 보여줄 문구를 담은 ApiError를 던진다. */
export async function request(path, { method = "GET", body } = {}) {
  if (USE_MOCK) {
    const { mockRequest } = await import("./mock.js");
    return mockRequest(path, { method, body });
  }

  const headers = { Accept: "application/json" };
  if (method !== "GET") headers["X-CSRFToken"] = csrfToken();
  if (body !== undefined) headers["Content-Type"] = "application/json";

  let response;
  try {
    response = await fetch(path, { method, headers, body: JSON.stringify(body) });
  } catch {
    throw new ApiError("서버에 연결하지 못했습니다. 인터넷 연결을 확인해 주세요.", 0);
  }

  // JSON이 아니면 undefined. 서버가 일부러 보낸 null(예: 측정기 없음)은 정상 값으로 받아요
  const data = await response.json().catch(() => undefined);
  if (!response.ok || data === undefined) {
    throw new ApiError(data?.detail ?? "요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.", response.status);
  }
  return data;
}
