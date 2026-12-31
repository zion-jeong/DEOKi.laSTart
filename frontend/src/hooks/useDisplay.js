import { useEffect, useLayoutEffect, useState } from "react";

import { isGuardian, isSenior, useAuth } from "./useAuth.js";

/*
 * 화면 설정(글자 크기 · 야간 모드 · 덕이 버튼 숨기기). 이 휴대폰에만 저장해요 (개인정보가 아니라서 괜찮아요).
 * 글자 크기: 글자 토큰이 rem이라 html 글자 크기만 바꾸면 모두 같이 커져요. "크게"는 1.3배예요.
 */
const KEY = "deoki_display";
const NORMAL_PX = 16;
const LARGE_PX = 20.8;

let current = read();
const listeners = new Set();

function read() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    // 예전에는 font에 0~4로 저장했어요 (3부터 크게)
    return { large: saved.large ?? saved.font >= 3, dark: saved.dark === true, hideBot: saved.hideBot === true };
  } catch {
    return { large: false, dark: false, hideBot: false };
  }
}

export function useDisplay() {
  const [display, setDisplay] = useState(current);
  useEffect(() => {
    listeners.add(setDisplay);
    return () => listeners.delete(setDisplay);
  }, []);

  const change = (part) => {
    current = { ...current, ...part };
    try {
      localStorage.setItem(KEY, JSON.stringify(current));
    } catch {
      // 저장이 막힌 브라우저에서는 이번에 켠 동안만 적용돼요
    }
    listeners.forEach((listener) => listener(current));
  };
  return { ...display, change };
}

/** 앱 맨 위에서 한 번: 글자 크기 · 야간 모드 · 역할별 색을 적용해요. 야간 모드는 로그인한 뒤에만 */
export function useApplyDisplay() {
  const { large, dark } = useDisplay();
  const { user } = useAuth();
  const app = isGuardian(user) ? "guardian" : isSenior(user) ? "senior" : "";
  // 한 번 깜빡이지 않게 그리기 전에 붙여요 (index.css의 data-app · data-theme)
  useLayoutEffect(() => {
    const { style, dataset } = document.documentElement;
    style.fontSize = `${large ? LARGE_PX : NORMAL_PX}px`;
    dataset.app = app;
    dataset.theme = app && dark ? "dark" : "";
  }, [app, large, dark]);
}
