/* 생년월일 "1948-03-15" → 화면 글자 (화면과 분리된 순수 함수) */
import { todayKey } from "./senior/dailyReport.js";

/** → "1948년 3월 15일" */
export function birthText(birth) {
  const [y, m, d] = birth.split("-").map(Number);
  return `${y}년 ${m}월 ${d}일`;
}

/** 오늘(한국 시각) 만 나이 */
export function ageOf(birth, today = todayKey()) {
  const years = Number(today.slice(0, 4)) - Number(birth.slice(0, 4));
  return today.slice(5) < birth.slice(5) ? years - 1 : years;
}

/** 건강 정보 카드 한 줄 → "1948.03.15 · 만 78세 · 여성". 서버가 안 준 것은 빼요 */
export const personLine = ({ birth_date: birth, age, gender }) =>
  [
    birth && birth.replaceAll("-", "."),
    birth ? `만 ${ageOf(birth)}세` : age && `만 ${age}세`,
    { male: "남성", female: "여성" }[gender],
  ]
    .filter(Boolean)
    .join(" · ");
