import { useEffect, useState } from "react";

import { fetchReadingsBetween } from "../api/glucose.js";
import { dayRange, readingsOfDay } from "../pages/senior/dailyReport.js";

// 날짜를 고르거나 다시 시도할 때마다 새 요청을 만들어요
const makeQuery = (dateKey) => ({ dateKey, range: dayRange(dateKey) });

/**
 * 하루(한국 시각 0시~24시) 혈당 기록 받아 오기.
 * 받아 온 기록은 화면 메모리에만 둬요 (브라우저에 저장하지 않음).
 * @param {string} dateKey "2026-12-16"
 */
export function useDailyReadings(dateKey, onSignedOut) {
  const [query, setQuery] = useState(() => makeQuery(dateKey));
  const [result, setResult] = useState({ query: null, readings: null, error: "" });

  // 날짜가 바뀌면 새 요청 (그리는 도중에 바로 맞춰요)
  if (query.dateKey !== dateKey) setQuery(makeQuery(dateKey));

  useEffect(() => {
    let alive = true; // 날짜를 빨리 넘기면 늦게 온 예전 결과는 버려요
    fetchReadingsBetween(query.range.start, query.range.end).then(
      (readings) => alive && setResult({ query, readings: readingsOfDay(readings, query.dateKey), error: "" }),
      (error) => {
        if (!alive) return;
        if (error.status === 401) onSignedOut?.();
        else setResult({ query, readings: null, error: error.message });
      },
    );
    return () => {
      alive = false;
    };
  }, [query, onSignedOut]);

  const loading = result.query !== query;
  return {
    loading,
    readings: loading ? null : result.readings,
    error: loading ? "" : result.error,
    retry: () => setQuery(makeQuery(query.dateKey)),
  };
}
