/* 약관 · 처리방침. 본문이 정해지면 body만 바꾸면 가입 창과 도움말에 함께 나와요 */
const DRAFT = "본문을 준비하고 있어요. 정해지면 여기에서 볼 수 있어요.";

export const TERMS = [
  { key: "service", title: "이용약관", agree: "이용약관 동의(필수)", body: DRAFT },
  { key: "privacy", title: "개인정보 처리방침", agree: "개인정보 수집·이용 동의(필수)", body: DRAFT },
  { key: "health", title: "민감정보(건강) 수집·이용", agree: "민감정보(건강) 수집·이용 동의(필수)", body: DRAFT },
];
