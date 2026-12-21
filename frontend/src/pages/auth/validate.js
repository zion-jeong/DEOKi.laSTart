// 입력값 검사 · 모양 맞추기

export const ID_RULE = /^[a-z0-9]{4,20}$/;
export const PW_RULE = /^(?=.*[A-Za-z])(?=.*\d).{8,}$/;
export const PHONE_RULE = /^01[0-9]-\d{3,4}-\d{4}$/;
export const EMAIL_RULE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** 숫자만 받아서 010-1234-5678 모양으로 */
export function formatPhone(value) {
  const d = value.replace(/\D/g, "").slice(0, 11);
  if (d.length < 4) return d;
  if (d.length < 8) return `${d.slice(0, 3)}-${d.slice(3)}`;
  return `${d.slice(0, 3)}-${d.slice(3, d.length - 4)}-${d.slice(-4)}`;
}

/** 아이디 칸 아래 안내: { tone: 'ok' | 'error', text } 또는 null */
/** available: true(쓸 수 있음) | false(이미 있음) | null(확인 중) */
export function idHint(id, available) {
  if (!id) return null;
  if (!ID_RULE.test(id)) return { tone: "error", text: "영문 소문자와 숫자 4~20자로 만들어 주세요" };
  if (available === false) return { tone: "error", text: "이미 쓰고 있는 아이디예요" };
  if (available === true) return { tone: "ok", text: "사용할 수 있는 아이디예요" };
  return { tone: "info", text: "확인하는 중이에요" };
}

export function pwHint(pw) {
  if (!pw || PW_RULE.test(pw)) return null;
  return { tone: "error", text: "8자 이상, 영문과 숫자를 섞어 주세요" };
}

export function pw2Hint(pw, pw2) {
  if (!pw2) return null;
  return pw === pw2 ? null : { tone: "error", text: "비밀번호가 서로 달라요" };
}
