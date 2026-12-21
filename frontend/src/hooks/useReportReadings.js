import { useEffect, useState } from "react";

import { fetchReadingsBetween } from "../api/glucose.js";
import { periodRange } from "../pages/senior/reportPeriod.js";

// 기간을 고를 때마다 새 기간을 만들어요 (다시 시도할 때도 "지금" 기준으로 새로 계산)
const makeQuery = (days) => ({ days, range: periodRange(days, new Date()) });

/**
 * 보고서 화면들이 같이 쓰는 혈당 기록 받아 오기.
 * 받아 온 기록은 화면 메모리에만 둬요 (브라우저에 저장하지 않음).
 */
export function useReportReadings(onSignedOut) {
  const [query, setQuery] = useState(() => makeQuery(7));
  const [result, setResult] = useState({ query: null, readings: null, error: "" });

  useEffect(() => {
    let alive = true; // 기간을 빨리 바꾸면 늦게 온 예전 결과는 버려요
    fetchReadingsBetween(query.range.start, query.range.end).then(
      (readings) => alive && setResult({ query, readings, error: "" }),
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
    days: query.days,
    range: query.range,
    loading,
    readings: loading ? null : result.readings,
    error: loading ? "" : result.error,
    setDays: (days) => setQuery(makeQuery(days)),
    retry: () => setQuery((q) => makeQuery(q.days)),
  };
}
