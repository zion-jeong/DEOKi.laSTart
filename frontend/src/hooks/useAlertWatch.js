import { useCallback, useEffect, useState } from "react";

import { fetchAlerts } from "../api/alerts.js";
import { useAuth } from "./useAuth.js";

const EVERY_MS = 20 * 1000;

/** 앱을 켜 둔 동안 20초마다 새 알림을 확인해요 (휴대폰 푸시는 다음 단계) */
export function useAlertWatch() {
  const { refresh } = useAuth();
  const [alerts, setAlerts] = useState([]);

  const load = useCallback(
    () =>
      fetchAlerts().then(
        (data) => setAlerts(data.alerts),
        () => {}, // 잠깐 끊긴 건 다음 확인 때 다시 받아요
      ),
    [],
  );

  useEffect(() => {
    load();
    const timer = setInterval(() => !document.hidden && load(), EVERY_MS);
    document.addEventListener("visibilitychange", load);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", load);
    };
  }, [load]);

  const reload = useCallback(() => Promise.all([load(), refresh()]), [load, refresh]);
  return { alerts, reload };
}

/** 아직 확인하지 않은 위급 알림 (넘어짐 · 응급 119) */
export const isEmergency = (alert) => ["emergency", "sos"].includes(alert.alert_type) && !alert.confirmed_at;
