// 입력값 검사 · 모양 맞추기

const PW_MIN = 4;
export const pwOk = (pw) => pw.length >= PW_MIN;
export const emailOk = (email) => /^[^\s@]+@[^\s@]+$/.test(email.trim());
export const PHONE_RULE = /^01[0-9]-\d{3,4}-\d{4}$/;

/** 숫자만 받아서 010-1234-5678 모양으로 */
export function formatPhone(value) {
  const d = value.replace(/\D/g, "").slice(0, 11);
  if (d.length < 4) return d;
  if (d.length < 8) return `${d.slice(0, 3)}-${d.slice(3)}`;
  return `${d.slice(0, 3)}-${d.slice(3, d.length - 4)}-${d.slice(-4)}`;
}

const wrong = (text) => ({ tone: "error", text });

/*
 * 칸 아래 안내: { tone: 'ok' | 'error', text } 또는 null
 * checked: 버튼을 눌러 본 뒤인지. 빈칸 안내는 그때부터 보여줘요
 */
export const requiredHint = (value, text, checked) => (checked && !value.trim() ? wrong(text) : null);

export const ID_EMPTY = "아이디를 입력해 주세요";
export const PW_EMPTY = "비밀번호를 입력해 주세요";

/** available: true(쓸 수 있음) | false(이미 있음) | null(모름) */
export function idHint(id, available, checked) {
  if (!id) return requiredHint(id, ID_EMPTY, checked);
  if (available === false) return wrong("이미 사용 중인 아이디입니다.");
  return available ? { tone: "ok", text: "사용할 수 있는 아이디예요" } : null;
}

export function pwHint(pw, checked) {
  if (!pw) return requiredHint(pw, PW_EMPTY, checked);
  return pwOk(pw) ? null : wrong(`${PW_MIN}글자 이상 입력해 주세요`);
}

/** 두 비밀번호가 같으면 글 없이 초록 테두리만 보여요 */
export function pw2Hint(pw, pw2, checked) {
  if (pw !== pw2) return pw2 || checked ? wrong("비밀번호가 일치하지 않습니다.") : null;
  return pwOk(pw) ? { tone: "ok" } : null;
}

export const emailHint = (email) =>
  email?.trim() && !emailOk(email) ? wrong("형식에 맞지 않는 메일 주소입니다. 다시 입력해 주세요.") : null;
