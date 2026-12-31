import { useState } from "react";

/** 스위치를 바로 바꿔 보여주고 저장해요. 저장이 안 되면 되돌리고 알려줘요. state는 useLoad 결과 */
export function useSave(state, send) {
  const [error, setError] = useState("");
  const save = async (change) => {
    const before = state.data;
    setError("");
    state.setData({ ...before, ...change });
    try {
      await send(change);
    } catch (failure) {
      state.setData(before);
      setError(failure.message);
    }
  };
  return { error, save };
}
