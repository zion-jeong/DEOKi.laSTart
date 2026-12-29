export class ApiError extends Error {
  constructor(message, status, notReady = false) {
    super(message);
    this.status = status;
    this.notReady = notReady; // 서버에 아직 없는 API
  }
}

// 로그인하면 값이 바뀌므로 저장하지 않고 매번 쿠키에서 읽는다.
function csrfToken() {
  return document.cookie.match(/(?:^|; )csrftoken=([^;]+)/)?.[1] ?? "";
}

/** 서버(Django)에 요청하고 JSON을 돌려준다. 실패하면 화면에 보여줄 문구를 담은 ApiError를 던진다. */
export async function request(path, { method = "GET", body } = {}) {
  // 확인용 빌드(npm run build:preview)에서만 예시 데이터로 답해요. 보통 빌드에는 이 코드가 들어가지 않아요
  if (import.meta.env.MODE === "preview") {
    const { answer } = await import("./preview.js");
    return answer(path, method, body);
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
  // 서버에 그 주소가 없으면 JSON이 아닌 404가 와요
  if (response.status === 404 && data === undefined) {
    throw new ApiError("서버에 아직 없는 기능이에요.", 404, true);
  }
  if (!response.ok || data === undefined) {
    throw new ApiError(data?.detail ?? "요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.", response.status);
  }
  return data;
}
