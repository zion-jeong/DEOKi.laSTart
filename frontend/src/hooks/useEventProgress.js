import { useEffect, useState } from "react";

import { fetchSosProgress } from "../api/alerts.js";

const PROGRESS_MS = 5000;

/** 응급 신고의 진행 상황을 5초마다 다시 물어요. 아직 못 받았으면 null */
export function useEventProgress(eventId) {
  const [progress, setProgress] = useState(null);
  useEffect(() => {
    if (!eventId) return undefined;
    let alive = true;
    let timer = 0;
    const tick = () =>
      fetchSosProgress(eventId).then(
        (data) => {
          if (!alive) return;
          setProgress(data);
          timer = setTimeout(tick, PROGRESS_MS);
        },
        // 서버에 진행 상황 API가 없으면 그만 물어요. 잠깐 끊긴 거면 다시 물어요
        (failure) => {
          if (alive && !failure.notReady) timer = setTimeout(tick, PROGRESS_MS);
        },
      );
    tick();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [eventId]);
  return progress;
}
