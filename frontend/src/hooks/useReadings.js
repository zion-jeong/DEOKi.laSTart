import { useCallback, useEffect, useState } from "react";

import { fetchReadings } from "../api/glucose.js";

/** 최근 혈당 기록(최신순). 로그인이 끊기면 onSignedOut을 부른다. */
export function useReadings(onSignedOut) {
  const [state, setState] = useState({ loading: true, readings: [], error: "" });

  const load = useCallback(
    () =>
      fetchReadings().then(
        ({ readings }) => setState({ loading: false, readings, error: "" }),
        (error) => {
          if (error.status === 401) onSignedOut();
          else setState((previous) => ({ ...previous, loading: false, error: error.message }));
        },
      ),
    [onSignedOut],
  );

  useEffect(() => {
    load();
  }, [load]);

  const reload = () => {
    setState((previous) => ({ ...previous, loading: true, error: "" }));
    return load();
  };

  return { ...state, reload };
}
