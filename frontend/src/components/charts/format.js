const dateTime = new Intl.DateTimeFormat("ko-KR", {
  month: "long",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
const time = new Intl.DateTimeFormat("ko-KR", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

// 서버는 UTC로 보내고, 화면에서는 기기의 시간대로 보여준다.
export const formatDateTime = (value) => dateTime.format(new Date(value));
export const formatTime = (value) => time.format(new Date(value));

/** "12:30" → "오후 12시 30분". 사용자 화면은 이 모양, 보호자 화면은 "12:30" 그대로 써요 */
export function spokenClock(clock) {
  const [h, m] = clock.split(":").map(Number);
  return `${h < 12 ? "오전" : "오후"} ${h % 12 || 12}시${m ? ` ${m}분` : ""}`;
}
export const spokenTime = (value) => spokenClock(formatTime(value));
