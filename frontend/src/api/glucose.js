import { request } from "./client.js";

// 5분 간격 하루치
export const fetchReadings = (limit = 288) => request(`/api/glucose/readings/?limit=${limit}`);

/** 사용자가 혈당을 직접 입력 (40~500 mg/dL, 측정 시각은 지난 24시간 안) → 저장된 기록 */
export const addManualReading = (valueMgDl, measuredAt) =>
  request("/api/glucose/readings/", {
    method: "POST",
    body: { value_mg_dl: valueMgDl, measured_at: measuredAt.toISOString() },
  });

// 서버가 한 번에 주는 최대 건수 (5분 간격 30일치)
const MAX_LIMIT = 8640;
// 60일이면 2번이면 되지만, 혹시 모를 무한 반복을 막는 안전장치
const MAX_PAGES = 20;

/**
 * start(포함) ~ end(미포함) 사이 혈당 기록을 모두 받아 최신순으로 돌려준다.
 * 서버가 has_more: true를 주면, 받은 것 중 가장 오래된 시각을 다음 end로 해서 이어 받는다.
 * 받은 기록은 메모리에만 두고 브라우저에 저장하지 않는다.
 */
export async function fetchReadingsBetween(start, end) {
  const all = [];
  let until = end.toISOString();

  for (let page = 0; page < MAX_PAGES; page += 1) {
    const query = new URLSearchParams({ start: start.toISOString(), end: until, limit: String(MAX_LIMIT) });
    const { readings, has_more: hasMore } = await request(`/api/glucose/readings/?${query}`);
    all.push(...readings);
    if (!hasMore || readings.length === 0) break;

    const oldest = readings[readings.length - 1].measured_at;
    if (oldest === until) break; // 더 앞으로 가지 못하면 멈춤
    until = oldest;
  }
  return all;
}
