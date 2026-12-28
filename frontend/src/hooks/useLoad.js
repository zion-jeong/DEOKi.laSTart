import { useCallback, useEffect, useState } from "react";

import { useAuth } from "./useAuth.js";

/**
 * 서버에서 받아 오기. load는 파일 맨 위 함수나 useCallback으로 만든 함수를 넘겨 주세요.
 * 로그인이 끊겼으면 로그인 상태를 다시 확인해요. 받은 값은 화면 메모리에만 둬요.
 * { loading, data, error, reload, setData }
 */
export function useLoad(load) {
  const { check } = useAuth();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState({ load: null, data: null, error: null });

  useEffect(() => {
    let alive = true; // 늦게 온 예전 결과는 버려요
    load().then(
      (data) => alive && setResult({ load, data, error: null }),
      (error) => {
        if (!alive) return;
        if (error.status === 401) check();
        else setResult({ load, data: null, error });
      },
    );
    return () => {
      alive = false;
    };
  }, [load, attempt, check]);

  const loading = result.load !== load;
  return {
    loading,
    data: loading ? null : result.data,
    error: loading ? null : result.error,
    reload: useCallback(() => setAttempt((n) => n + 1), []),
    setData: useCallback((data) => setResult((r) => ({ ...r, data, error: null })), []),
  };
}
