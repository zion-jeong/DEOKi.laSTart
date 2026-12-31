import { shiftDay, todayKey } from "./senior/dailyReport.js";
import { formatDateKey } from "./senior/sensorUsage.js";

/** 오늘 · 어제 · 12월 27일 (일) */
export const dayName = (key) => {
  if (key === todayKey()) return "오늘";
  if (key === shiftDay(todayKey(), -1)) return "어제";
  return formatDateKey(key);
};
