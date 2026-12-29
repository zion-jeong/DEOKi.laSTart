import { useCallback, useMemo, useState } from "react";

import { fetchReadingsBetween } from "../api/glucose.js";
import { periodRange } from "../pages/senior/reportPeriod.js";
import { useLoad } from "./useLoad.js";

/**
 * 기간 보고서들이 같이 쓰는 혈당 기록 받아 오기. 기간을 고를 때마다 "지금" 기준으로 새로 계산해요.
 * 받아 온 기록은 화면 메모리에만 둬요 (브라우저에 저장하지 않음).
 */
export function useReportReadings(linkId, firstDays = 7) {
  const [days, setDays] = useState(firstDays);
  const range = useMemo(() => periodRange(days, new Date()), [days]);
  const load = useCallback(() => fetchReadingsBetween(range.start, range.end, linkId), [range, linkId]);
  return { days, range, setDays, state: useLoad(load) };
}
