const dateTime = new Intl.DateTimeFormat("ko-KR", {
  month: "long",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});
const time = new Intl.DateTimeFormat("ko-KR", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });


// 서버는 UTC로 보내고, 화면에서는 기기의 시간대로 보여준다.
export const formatDateTime = (value) => dateTime.format(new Date(value));
export const formatTime = (value) => time.format(new Date(value));

export function readingText({ value_mg_dl: value, glucose_level: level }) {
  if (value !== null) return `${value} mg/dL`;
  if (level === "out_low") return "측정 범위보다 낮음";
  if (level === "out_high") return "측정 범위보다 높음";
  return "수치 없음";
}
