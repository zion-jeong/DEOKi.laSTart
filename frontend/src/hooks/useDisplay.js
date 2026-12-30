import { useLayoutEffect, useEffect, useState } from "react";

import { isGuardian, isSenior, useAuth } from "./useAuth.js";

/*
 * 화면 설정(밝기 · 글씨 크기 · 야간 모드). 이 휴대폰에만 저장해요 (개인정보가 아니라서 괜찮아요).
 * 글씨 크기: 글자 토큰이 rem이라 html 글자 크기만 바꾸면 모두 같이 커져요.
 * 밝기: 웹은 휴대폰 밝기를 못 바꿔서, 화면 위에 어두운 막을 덮어요. "보통"이 막 없는 상태예요.
 * 밝기는 사용자 설정에만, 야간 모드는 보호자 설정에만 있어서 그 역할일 때만 적용해요.
 */
const KEY = "deoki_display";
export const BRIGHTNESS = ["아주 어둡게", "어둡게", "보통"];
export const FONT_SIZES = ["아주 작게", "작게", "보통", "크게", "아주 크게"];
const DIM = [0.45, 0.25, 0];
const FONT_PX = [14, 15, 16, 18, 20];
const DEFAULT = { brightness: 2, font: 2, dark: false };

let current = read();
const listeners = new Set();

function read() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    return {
      brightness: DIM[saved.brightness] === undefined ? DEFAULT.brightness : saved.brightness,
      font: FONT_PX[saved.font] === undefined ? DEFAULT.font : saved.font,
      dark: saved.dark === true,
    };
  } catch {
    return DEFAULT;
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

/** 앱 맨 위에서 한 번: 글씨 크기 · 야간 모드 · 역할별 색을 적용하고, 화면을 어둡게 할 정도를 돌려줘요 */
export function useApplyDisplay() {
  const { brightness, font, dark } = useDisplay();
  const { user } = useAuth();
  const guardian = isGuardian(user);
  const app = guardian ? "guardian" : isSenior(user) ? "senior" : "";
  useEffect(() => {
    document.documentElement.style.fontSize = `${FONT_PX[font]}px`;
  }, [font]);
  // 색이 한 번 깜빡이지 않게 그리기 전에 붙여요 (index.css의 data-app · data-theme)
  useLayoutEffect(() => {
    document.documentElement.dataset.app = app;
    document.documentElement.dataset.theme = guardian && dark ? "dark" : "";
  }, [app, guardian, dark]);
  return guardian ? 0 : DIM[brightness];
}
