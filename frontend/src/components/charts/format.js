const dateTime = new Intl.DateTimeFormat("ko-KR", {
  month: "long",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});
const time = new Intl.DateTimeFormat("ko-KR", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

const TRENDS = {
  doubleUp: "매우 빠르게 오르는 중",
  singleUp: "빠르게 오르는 중",
  fortyFiveUp: "조금씩 오르는 중",
  flat: "변화가 적음",
  fortyFiveDown: "조금씩 내려가는 중",
  singleDown: "빠르게 내려가는 중",
  doubleDown: "매우 빠르게 내려가는 중",
};

// 서버는 UTC로 보내고, 화면에서는 기기의 시간대로 보여준다.
export const formatDateTime = (value) => dateTime.format(new Date(value));
export const formatTime = (value) => time.format(new Date(value));
export const trendText = (trend) => TRENDS[trend] ?? "";

export function readingText({ value_mg_dl: value, status }) {
  if (value !== null) return `${value} mg/dL`;
  if (status === "low") return "측정 범위보다 낮음";
  if (status === "high") return "측정 범위보다 높음";
  return "수치 없음";
}
