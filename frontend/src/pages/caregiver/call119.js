import { recordCall119 } from "../../api/alerts.js";

/*
 * 시연용: "119 신고"를 누르면 진짜 119가 아니라 VITE_EMERGENCY_TEL에 적은 팀원 번호로 전화해요.
 * 번호는 저장소에 올리지 않고 frontend/.env.local에만 적어요 (README "시연용 신고 번호").
 */
const TEL = (import.meta.env.VITE_EMERGENCY_TEL ?? "").replace(/\D/g, "");
const PREVIEW = import.meta.env.MODE === "preview"; // 확인용 앱은 번호가 없으면 전화 없이 화면만 보여줘요

/** 전화를 걸고 신고했다고 남겨요. 번호가 없으면 화면에 보여줄 안내 글을 돌려줘요 */
export function call119(eventId, onRecorded = () => {}) {
  if (!TEL && !PREVIEW) return "시연용 신고 번호가 아직 없어요";
  if (eventId) recordCall119(eventId).then(onRecorded, () => {}); // 기록이 안 돼도 전화는 걸려요
  if (TEL) window.location.assign(`tel:${TEL}`);
  return "";
}
