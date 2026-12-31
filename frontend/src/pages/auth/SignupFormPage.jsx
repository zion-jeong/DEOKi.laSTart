import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

import { checkUsername } from "../../api/auth.js";
import Button from "../../components/ui/Button.jsx";
import { Steps } from "../../components/ui/controls.jsx";
import { BottomActions, Content, Screen } from "../../components/ui/Screen.jsx";
import TextField from "../../components/ui/TextField.jsx";
import TopBar from "../../components/ui/TopBar.jsx";
import { BirthSheet } from "../../components/ui/WheelSheet.jsx";
import { useAuth } from "../../hooks/useAuth.js";
import { birthText } from "../age.js";
import ConsentSheet from "./ConsentSheet.jsx";
import { emailHint, formatPhone, idHint, PHONE_RULE, pw2Hint, pwHint, requiredHint } from "./validate.js";

// 서버가 받는 아이디 모양. 이 모양이 아니면 서버의 중복 확인이 늘 "못 씀"이라서, 겹친 아이디로 잘못 알리지 않게 묻지 않아요
const SERVER_ID = /^[a-z0-9]{4,20}$/;

/** 아이디가 이미 있는지 서버에 물어봐요 (입력을 멈추고 0.4초 뒤). 결과: null(모름) | true(쓸 수 있음) | false(이미 있음) */
function useUsernameAvailable(username) {
  const [result, setResult] = useState({ username: "", available: null });
  useEffect(() => {
    if (!SERVER_ID.test(username)) return undefined;
    const timer = setTimeout(() => {
      checkUsername(username).then(
        ({ available }) => setResult({ username, available }),
        () => setResult({ username, available: null }),
      );
    }, 400);
    return () => clearTimeout(timer);
  }, [username]);
  return result.username === username ? result.available : null;
}

/*
 * Figma: COM_회원가입 2 사용자 정보 입력 (사용자 · 보호자)
 * 이름 → 생년월일(사용자만) → 아이디 → 비밀번호 → 휴대폰 → 이메일(선택). 성별은 사용자만 건강 정보에서 골라요.
 * [가입하기]를 누르면 빠진 칸을 알려 주고, 다 맞으면 약관 동의 창이 떠요. 모두 동의해야 서버로 보내요.
 */
export default function SignupFormPage({ role }) {
  const senior = role === "senior";
  const { signup } = useAuth();
  const navigate = useNavigate();
  const form = useRef(null);
  const [f, setF] = useState({ id: "", pw: "", pw2: "", name: "", birth: "", phone: "", email: "" });
  const [pickingBirth, setPickingBirth] = useState(false);
  const [checked, setChecked] = useState(false); // [가입하기]를 눌러 봤는지
  const [consent, setConsent] = useState(false);
  const set = (key, format = (v) => v) => (e) => setF({ ...f, [key]: format(e.target.value) });

  const available = useUsernameAvailable(f.id);
  const hintsOf = (on) => ({
    name: requiredHint(f.name, "이름을 정확하게 입력하세요", on),
    birth: senior ? requiredHint(f.birth, "생년월일을 골라 주세요", on) : null,
    id: idHint(f.id, available, on),
    pw: pwHint(f.pw, on),
    pw2: pw2Hint(f.pw, f.pw2, on),
    phone: on && !PHONE_RULE.test(f.phone) ? { tone: "error", text: "휴대폰 번호를 입력해 주세요" } : null,
    email: emailHint(f.email),
  });
  const hints = hintsOf(checked);

  const next = (e) => {
    e.preventDefault();
    setChecked(true);
    if (Object.values(hintsOf(true)).some((hint) => hint?.tone === "error")) {
      // 안내가 그려진 뒤 첫 번째로 틀린 칸으로 옮겨요
      requestAnimationFrame(() => form.current?.querySelector("[aria-invalid=true]")?.focus());
      return;
    }
    setConsent(true);
  };

  const submit = async () => {
    const data = {
      role,
      username: f.id,
      password: f.pw,
      name: f.name.trim(),
      phone: f.phone,
      email: f.email.trim(),
      agreed: true,
    };
    await signup(senior ? { ...data, birth_date: f.birth, health_agreed: true } : data);
    navigate("/signup/done", { replace: true });
  };

  return (
    <Screen>
      <TopBar title={senior ? "사용자 회원가입" : "보호자 회원가입"} back />
      <form ref={form} noValidate onSubmit={next} className="flex flex-1 flex-col">
        <Content gap="gap-lg">
          <Steps current={2} total={2} label="내 정보 입력" />
          <TextField
            label="이름"
            required
            placeholder="이름을 입력하세요"
            autoComplete="name"
            maxLength={20}
            value={f.name}
            onChange={set("name")}
            hint={hints.name}
          />
          {senior && (
            <TextField as="button" type="button" label="생년월일" required onClick={() => setPickingBirth(true)} hint={hints.birth}>
              {f.birth ? birthText(f.birth) : <span className="text-ink-disabled">눌러서 고르세요</span>}
            </TextField>
          )}
          <TextField
            label="아이디"
            required
            placeholder="아이디를 입력하세요"
            autoCapitalize="none"
            autoComplete="username"
            value={f.id}
            onChange={set("id", (v) => v.trim())}
            hint={hints.id}
          />
          <TextField
            label="비밀번호"
            required
            type="password"
            placeholder="4글자 이상"
            autoComplete="new-password"
            value={f.pw}
            onChange={set("pw")}
            hint={hints.pw}
          />
          <TextField
            label="비밀번호 확인"
            required
            type="password"
            placeholder="한 번 더 입력하세요"
            autoComplete="new-password"
            value={f.pw2}
            onChange={set("pw2")}
            hint={hints.pw2}
          />
          <TextField
            label="휴대폰 번호"
            required
            inputMode="numeric"
            autoComplete="tel"
            placeholder="010-0000-0000"
            value={f.phone}
            onChange={set("phone", formatPhone)}
            hint={hints.phone}
          />
          <TextField
            label="이메일"
            optional
            type="email"
            autoComplete="email"
            placeholder="example@email.com"
            value={f.email}
            onChange={set("email")}
            hint={hints.email}
          />
        </Content>
        <BottomActions>
          <Button type="submit">가입하기</Button>
        </BottomActions>
      </form>
      {pickingBirth && (
        <BirthSheet
          initial={f.birth || undefined}
          onClose={() => setPickingBirth(false)}
          onDone={(birth) => {
            setF({ ...f, birth });
            setPickingBirth(false);
          }}
        />
      )}
      {consent && <ConsentSheet health={senior} onClose={() => setConsent(false)} onAgree={submit} />}
    </Screen>
  );
}
