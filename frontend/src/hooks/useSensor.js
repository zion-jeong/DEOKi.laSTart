import { useCallback, useEffect, useState } from "react";

import { fetchSensor, registerSensor, updateSensorWearDays } from "../api/sensor.js";

/**
 * 지금 쓰는 혈당측정기 정보 받아 오기 · 등록 · 사용 기간 저장.
 * 받은 값은 화면 메모리에만 둬요 (브라우저에 저장하지 않음).
 * sensor: 측정기 정보, 없으면 null
 */
export function useSensor(onSignedOut) {
  const [attempt, setAttempt] = useState(0); // 다시 시도할 때마다 1씩 올려요
  const [result, setResult] = useState({ attempt: -1, sensor: null, error: "" });

  useEffect(() => {
    let alive = true;
    fetchSensor().then(
      (sensor) => alive && setResult({ attempt, sensor, error: "" }),
      (error) => {
        if (!alive) return;
        if (error.status === 401) onSignedOut?.();
        else setResult({ attempt, sensor: null, error: error.message });
      },
    );
    return () => {
      alive = false;
    };
  }, [attempt, onSignedOut]);

  /** 서버에 보내고 받은 측정기 정보로 바꿔요. 실패하면 화면에 보여줄 문구를 담은 오류를 던져요 */
  const save = useCallback(
    async (send) => {
      try {
        const sensor = await send();
        setResult((r) => ({ ...r, sensor }));
      } catch (error) {
        if (error.status === 401) onSignedOut?.();
        throw error;
      }
    },
    [onSignedOut],
  );

  const loading = result.attempt !== attempt;
  return {
    loading,
    sensor: loading ? null : result.sensor,
    error: loading ? "" : result.error,
    retry: () => setAttempt((n) => n + 1),
    register: useCallback(() => save(registerSensor), [save]),
    saveWearDays: useCallback((days) => save(() => updateSensorWearDays(days)), [save]),
  };
}
