import { request } from "./client.js";

/*
 * 덕이와 대화. [서버 준비 필요]
 * 말은 휴대폰에서 글자로 바꾼 뒤 글자만 보내요. 소리는 우리 서버로 보내지 않아요.
 * linkId가 있으면 보호자가 돌보는 분에 대해 묻는 대화예요.
 */

/** 지난 대화 (최신 30개) → { messages: [{ message_id, role: "me" | "deoki", text, at }], next_cursor } */
export const fetchChat = (linkId) => request(`/api/chat/?limit=30${linkId ? `&link_id=${linkId}` : ""}`);

/** 한마디 보내기 → { reply: { message_id, text, at } } */
export const sendChat = (message, linkId) =>
  request("/api/chat/", { method: "POST", body: linkId ? { message, link_id: linkId } : { message } });
