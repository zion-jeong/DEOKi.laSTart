import { createContext, createElement, useContext, useState } from "react";
import { useParams } from "react-router-dom";

import { fetchLinks } from "../api/auth.js";
import { fetchCareSeniors } from "../api/care.js";
import { useLoad } from "./useLoad.js";

const CareContext = createContext(null);

/**
 * 돌보는 분 목록. 서버에 한눈에 보기 API가 아직 없으면 연결 목록(이름 · 관계)만 보여줘요.
 * 이때 readings는 null이라 화면에 "혈당 준비 중"이 나와요 (값을 지어내지 않아요).
 */
async function loadSeniors() {
  try {
    return (await fetchCareSeniors()).seniors;
  } catch (error) {
    if (!error.notReady) throw error;
    const { seniors } = await fetchLinks();
    return seniors.filter((s) => s.approved).map((s) => ({ ...s, readings: null, schedules: null }));
  }
}

/** 보호자 화면 맨 위에서 한 번 감싸요. 보고서와 돌봄 탭이 같은 사람을 보게 해요 */
export function CareProvider({ children }) {
  const state = useLoad(loadSeniors);
  const [pickedId, pick] = useState(null);
  const seniors = state.data ?? [];
  const senior = seniors.find((s) => s.link_id === pickedId) ?? seniors[0] ?? null;
  return createElement(CareContext.Provider, { value: { ...state, seniors, senior, pick } }, children);
}

/** 사용자 화면에서는 null */
export const useCare = () => useContext(CareContext);

/**
 * 사용자 · 보호자가 같이 쓰는 화면에서 "누구의 정보인지".
 * 사용자면 { linkId: undefined, canEdit: true }, 보호자면 고른 분
 */
export function useSubject() {
  const care = useCare();
  const { linkId } = useParams();
  const { seniors, senior } = care ?? {};
  const picked = linkId ? seniors?.find((s) => String(s.link_id) === linkId) : senior;
  return {
    guardian: Boolean(care),
    senior: picked ?? null,
    linkId: care ? picked?.link_id : undefined,
    canEdit: !care || picked?.level === "primary",
    loading: Boolean(care?.loading),
  };
}
