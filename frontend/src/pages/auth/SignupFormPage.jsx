// [백엔드 임시 화면] 12-22 백엔드가 생성한 임시 화면이에요. 기능 확인용이라 디자인은 프론트엔드에서 확인 · 수정해 주세요. (역할별 입력칸 · 성별 · 동의 추가, 이메일 삭제)
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { checkUsername } from "../../api/auth.js";
import BirthPicker from "../../components/ui/BirthPicker.jsx";
import Button from "../../components/ui/Button.jsx";
import { Checkbox, Segmented, Steps } from "../../components/ui/controls.jsx";
import Notice from "../../components/ui/Notice.jsx";
import { BottomActions, Content, Screen } from "../../components/ui/Screen.jsx";
import TextField from "../../components/ui/TextField.jsx";
import TopBar from "../../components/ui/TopBar.jsx";
import { useAuth } from "../../hooks/useAuth.js";
import { ID_RULE, PHONE_RULE, PW_RULE, formatPhone, idHint, pw2Hint, pwHint } from "./validate.js";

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

const THIS_YEAR = new Date().getFullYear();
const YEAR_RULE = /^\d{4}$/;
const validYear = (y) => YEAR_RULE.test(y) && Number(y) >= 1900 && Number(y) <= THIS_YEAR;

/*
 * Figma: COM_회원가입 2 사용자 정보 입력 (51:122) — S06
 *        COM_회원가입 보호자 정보 입력 (51:171) — S09
 * 공통: 아이디 · 비밀번호 · 이름 · 성별 · 휴대폰 · 개인정보 동의
 * 사용자만: 생년월일 · 건강정보 동의 / 보호자만: 출생연도 (나이로 보여줘요)
 * 사용자: 아이디 → 비밀번호 → 이름·성별 → 생년월일·휴대폰 → 동의
 * 보호자: 이름·성별 → 출생연도·휴대폰 → 아이디 → 비밀번호 → 동의
 */
export default function SignupFormPage({ role }) {
  const senior = role === "senior";
  const { signup } = useAuth();
  const navigate = useNavigate();
  const [f, setF] = useState({ id: "", pw: "", pw2: "", name: "", gender: "", birth: "", year: "", phone: "" });
  const [agreed, setAgreed] = useState(false);
  const [healthAgreed, setHealthAgreed] = useState(false);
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
    f.gender &&
    PHONE_RULE.test(f.phone) &&
    agreed &&
    (senior ? f.birth && healthAgreed : validYear(f.year));

  const submit = async (e) => {
    e.preventDefault();
    if (!valid || busy) return;
    setBusy(true);
    setError("");
    const common = {
      role,
      username: f.id,
      password: f.pw,
      name: f.name.trim(),
      gender: f.gender,
      phone: f.phone,
      agreed,
    };
    try {
      await signup(
        senior
          ? { ...common, birth_date: f.birth.replaceAll(".", "-"), health_agreed: healthAgreed }
          : { ...common, birth_year: Number(f.year) },
      );
      navigate(senior ? "/signup/done" : "/link", { replace: true });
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

  const phone = (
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
  );

  const person = (
    <>
      <TextField
        label="이름"
        required
        placeholder="이름"
        autoComplete="name"
        maxLength={20}
        value={f.name}
        onChange={set("name")}
      />
      <div className="flex flex-col gap-sm">
        <p className="text-body font-medium text-ink">
          성별<span className="text-sos"> *</span>
        </p>
        <Segmented
          value={f.gender}
          onChange={(gender) => setF({ ...f, gender })}
          options={[
            { value: "male", label: "남" },
            { value: "female", label: "여" },
          ]}
        />
      </div>
      <div className="flex gap-md">
        {senior ? (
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
        ) : (
          <TextField
            label="출생연도"
            required
            className="flex-1"
            inputMode="numeric"
            placeholder="예: 1975"
            maxLength={4}
            value={f.year}
            onChange={(e) => setF({ ...f, year: e.target.value.replace(/\D/g, "") })}
            hint={
              f.year.length === 4
                ? validYear(f.year)
                  ? { tone: "info", text: `${THIS_YEAR - Number(f.year)}세` }
                  : { tone: "error", text: "출생연도를 다시 확인해 주세요" }
                : null
            }
          />
        )}
        {phone}
      </div>
    </>
  );

  // 약관 본문은 아직 없어요. 내용이 정해지면 "보기"를 붙여요
  const agreements = (
    <div className="flex flex-col">
      <Checkbox checked={agreed} onChange={setAgreed}>
        [필수] 개인정보 수집·이용 동의
      </Checkbox>
      {senior && (
        <Checkbox checked={healthAgreed} onChange={setHealthAgreed}>
          [필수] 건강정보(혈당 등) 수집·이용 동의
        </Checkbox>
      )}
    </div>
  );

  return (
    <Screen>
      <TopBar title={senior ? "사용자 회원가입" : "보호자 회원가입"} back />
      <form onSubmit={submit} className="flex flex-1 flex-col">
        <Content gap="gap-md">
          <Steps current={2} total={2} label="내 정보 입력" />
          {error && <Notice>{error}</Notice>}
          {senior ? (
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
          {agreements}
        </Content>
        <BottomActions>
          <Button type="submit" disabled={!valid || busy}>
            {busy ? "가입하는 중" : "가입하기"}
          </Button>
        </BottomActions>
      </form>
      {senior && (
        <BirthPicker
          open={pickerOpen}
          initial={f.birth || "1950.01.01"}
          onClose={() => setPickerOpen(false)}
          onDone={(v) => {
            setF({ ...f, birth: v });
            setPickerOpen(false);
          }}
        />
      )}
    </Screen>
  );
}
