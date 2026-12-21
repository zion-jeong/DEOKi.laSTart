import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { checkUsername } from "../../api/auth.js";
import BirthPicker from "../../components/ui/BirthPicker.jsx";
import Button from "../../components/ui/Button.jsx";
import { Steps } from "../../components/ui/controls.jsx";
import Notice from "../../components/ui/Notice.jsx";
import { BottomActions, Content, Screen } from "../../components/ui/Screen.jsx";
import TextField from "../../components/ui/TextField.jsx";
import TopBar from "../../components/ui/TopBar.jsx";
import { useAuth } from "../../hooks/useAuth.js";
import { EMAIL_RULE, ID_RULE, PHONE_RULE, PW_RULE, formatPhone, idHint, pw2Hint, pwHint } from "./validate.js";

/** 아이디를 쓸 수 있는지 서버에 물어봐요 (입력을 멈추고 0.4초 뒤). 결과: null(모름) | true | false */
function useUsernameAvailable(username) {
  const [result, setResult] = useState({ username: "", available: null });
  useEffect(() => {
    if (!ID_RULE.test(username)) return;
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
 * Figma: COM_회원가입 2 사용자 정보 입력 (51:122) — S06
 *        COM_회원가입 보호자 정보 입력 (51:171) — S09
 * 사용자: 아이디 → 비밀번호 → 이름 → 생년월일·휴대폰 → 이메일
 * 보호자: 이름 → 생년월일·휴대폰 → 이메일 → 아이디 → 비밀번호
 */
export default function SignupFormPage({ role }) {
  const { signup } = useAuth();
  const navigate = useNavigate();
  const [f, setF] = useState({ id: "", pw: "", pw2: "", name: "", birth: "", phone: "", email: "" });
  const [pickerOpen, setPickerOpen] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const available = useUsernameAvailable(f.id);
  const valid =
    ID_RULE.test(f.id) &&
    available === true &&
    PW_RULE.test(f.pw) &&
    f.pw === f.pw2 &&
    f.name.trim() &&
    f.birth &&
    PHONE_RULE.test(f.phone) &&
    (!f.email || EMAIL_RULE.test(f.email));

  const submit = async (e) => {
    e.preventDefault();
    if (!valid || busy) return;
    setBusy(true);
    setError("");
    try {
      await signup({
        role,
        username: f.id,
        password: f.pw,
        name: f.name.trim(),
        birth_date: f.birth.replaceAll(".", "-"),
        phone: f.phone,
        email: f.email,
      });
      navigate(role === "senior" ? "/signup/done" : "/link", { replace: true });
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  };

  const account = (
    <>
      <TextField
        label="아이디"
        required
        placeholder="영문 소문자 · 숫자 4~20자"
        autoCapitalize="none"
        autoComplete="username"
        value={f.id}
        onChange={(e) => setF({ ...f, id: e.target.value.toLowerCase() })}
        hint={idHint(f.id, available)}
      />
      <TextField
        label="비밀번호"
        required
        type="password"
        placeholder="8자 이상, 영문과 숫자 섞기"
        autoComplete="new-password"
        value={f.pw}
        onChange={set("pw")}
        hint={pwHint(f.pw)}
      />
      <TextField
        label="비밀번호 다시 입력"
        required
        type="password"
        placeholder="비밀번호를 한 번 더 입력해 주세요"
        autoComplete="new-password"
        value={f.pw2}
        onChange={set("pw2")}
        hint={pw2Hint(f.pw, f.pw2)}
      />
    </>
  );

  const person = (
    <>
      <TextField label="이름" required placeholder="이름" autoComplete="name" value={f.name} onChange={set("name")} />
      <div className="flex gap-md">
        <TextField
          as="button"
          type="button"
          label="생년월일"
          required
          onClick={() => setPickerOpen(true)}
          inputClassName={f.birth ? "" : "text-ink-disabled"}
          className="flex-1"
        >
          {f.birth || "고르기"}
        </TextField>
        <TextField
          label="휴대폰 번호"
          required
          className="flex-1"
          inputMode="numeric"
          autoComplete="tel"
          placeholder="010-0000-0000"
          value={f.phone}
          onChange={(e) => setF({ ...f, phone: formatPhone(e.target.value) })}
        />
      </div>
      <TextField
        label="이메일 (선택)"
        type="email"
        placeholder="example@email.com"
        autoComplete="email"
        value={f.email}
        onChange={set("email")}
        hint={f.email && !EMAIL_RULE.test(f.email) ? { tone: "error", text: "이메일 모양이 맞지 않아요" } : null}
      />
    </>
  );

  return (
    <Screen>
      <TopBar title={role === "senior" ? "사용자 회원가입" : "보호자 회원가입"} back />
      <form onSubmit={submit} className="flex flex-1 flex-col">
        <Content gap="gap-md">
          {role === "senior" && <Steps current={2} total={2} label="내 정보 입력" />}
          {error && <Notice>{error}</Notice>}
          {role === "senior" ? (
            <>
              {account}
              {person}
            </>
          ) : (
            <>
              {person}
              {account}
            </>
          )}
        </Content>
        <BottomActions>
          <Button type="submit" disabled={!valid || busy}>
            {busy ? "가입하는 중" : "가입하기"}
          </Button>
        </BottomActions>
      </form>
      <BirthPicker
        open={pickerOpen}
        initial={f.birth || (role === "senior" ? "1950.01.01" : "1975.01.01")}
        onClose={() => setPickerOpen(false)}
        onDone={(v) => {
          setF({ ...f, birth: v });
          setPickerOpen(false);
        }}
      />
    </Screen>
  );
}
