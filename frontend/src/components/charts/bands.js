/* 혈당 그래프 바탕 띠. 위에서부터 [아래 값, 위 값, 색] */
export const BANDS = [
  [250, 1000, "var(--color-band-danger)"],
  [180, 250, "var(--color-band-warn)"],
  [70, 180, "var(--color-band-ok)"],
  [54, 70, "var(--color-band-warn)"],
  [0, 54, "var(--color-band-danger)"],
];
export const TARGET = [70, 180];
export const AXIS = 12; // 축 글자 크기(px). 글씨 크기 설정과 상관없이 고정해야 그래프가 안 겹쳐요
