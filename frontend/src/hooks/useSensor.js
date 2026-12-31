import { createContext, createElement, useCallback, useContext } from "react";

import { fetchSensor } from "../api/sensor.js";
import { useCare, useSubject } from "./useCare.js";
import { useLoad } from "./useLoad.js";

const SensorContext = createContext(null);

/**
 * 지금 보는 사람의 혈당측정기 (사용자는 본인, 보호자는 고른 분). 로그인한 뒤 화면 맨 위에서 한 번 감싸요.
 * useLoad와 같은 모양이고, data가 null이면 연결 안 됨이에요.
 */
export function SensorProvider({ children }) {
  const guardian = Boolean(useCare());
  const { linkId } = useSubject();
  // 보호자는 볼 사람이 정해진 뒤에만 불러요
  const state = useLoad(useCallback(async () => (guardian && !linkId ? null : fetchSensor(linkId)), [guardian, linkId]));
  return createElement(SensorContext.Provider, { value: state }, children);
}

export const useSensor = () => useContext(SensorContext);
