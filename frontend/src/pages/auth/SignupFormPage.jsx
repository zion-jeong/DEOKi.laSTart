import { Calendar } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { checkUsername } from "../../api/auth.js";
import BirthPicker from "../../components/ui/BirthPicker.jsx";
import Button from "../../components/ui/Button.jsx";
import { Segmented, Steps } from "../../components/ui/controls.jsx";
import ConsentSheet from "./ConsentSheet.jsx";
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
 * Figma: COM_회원가입 2 사용자 정보 입력 (사용자 · 보호자)
 * 이름 → 아이디 → 비밀번호 → 휴대폰 → 성별 → 생년월일(사용자) / 출생연도(보호자, 나이로 보여줘요)
 * 성별과 생년월일은 서버가 가입할 때 꼭 받아서 같은 화면에 이어 둬요.
 * [가입하기]를 누르면 약관 동의 창이 뜨고, 모두 동의해야 서버로 보내요.
 */
export default function SignupFormPage({ role }) {
  const senior = role === "senior";
  const { signup } = useAuth();
  const navigate = useNavigate();
  const [f, setF] = useState({ id: "", pw: "", pw2: "", name: "", gender: "", birth: "", year: "", phone: "" });
  const [sheet, setSheet] = useState(null); // "birth" | "consent"
  const set = (key, format = (v) => v) => (e) => setF({ ...f, [key]: format(e.target.value) });

  const available = useUsernameAvailable(f.id);
  const valid =
    ID_RULE.test(f.id) &&
    available === true &&
    PW_RULE.test(f.pw) &&
    f.pw === f.pw2 &&
    f.name.trim() &&
    f.gender &&
    PHONE_RULE.test(f.phone) &&
    (senior ? f.birth : validYear(f.year));

  const submit = async () => {
    const common = {
      role,
      username: f.id,
      password: f.pw,
      name: f.name.trim(),
      gender: f.gender,
      phone: f.phone,
      agreed: true,
    };
    await signup(
      senior
        ? { ...common, birth_date: f.birth.replaceAll(".", "-"), health_agreed: true }
        : { ...common, birth_year: Number(f.year) },
    );
    navigate("/signup/done", { replace: true });
  };

  return (
    <Screen>
      <TopBar title={senior ? "사용자 회원가입" : "보호자 회원가입"} back />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (valid) setSheet("consent");
        }}
        className="flex flex-1 flex-col"
      >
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
          />
          <TextField
            label="아이디"
            required
            placeholder="영문 소문자 · 숫자 4~20자"
            autoCapitalize="none"
            autoComplete="username"
            value={f.id}
            onChange={set("id", (v) => v.toLowerCase())}
            hint={idHint(f.id, available)}
          />
          <TextField
            label="비밀번호"
            required
            type="password"
            placeholder="영문과 숫자를 섞어 8글자 이상"
            autoComplete="new-password"
            value={f.pw}
            onChange={set("pw")}
            hint={pwHint(f.pw)}
          />
          <TextField
            label="비밀번호 확인"
            required
            type="password"
            placeholder="한 번 더 입력하세요"
            autoComplete="new-password"
            value={f.pw2}
            onChange={set("pw2")}
            hint={pw2Hint(f.pw, f.pw2)}
          />
          <TextField
            label="휴대폰 번호"
            required
            inputMode="numeric"
            autoComplete="tel"
            placeholder="010-0000-0000"
            value={f.phone}
            onChange={set("phone", formatPhone)}
          />
          <div className="flex flex-col gap-sm">
            <p className="text-body font-medium text-ink">
              성별<span className="text-sos"> *</span>
            </p>
            <Segmented
              value={f.gender}
              onChange={(gender) => setF({ ...f, gender })}
              options={[
                { value: "female", label: "여성" },
                { value: "male", label: "남성" },
              ]}
            />
          </div>
          {senior ? (
            <TextField
              as="button"
              type="button"
              label="생년월일"
              required
              icon={Calendar}
              onClick={() => setSheet("birth")}
              inputClassName={f.birth ? "" : "text-ink-disabled"}
            >
              {f.birth || "고르기"}
            </TextField>
          ) : (
            <TextField
              label="출생연도"
              required
              inputMode="numeric"
              placeholder="예) 1975"
              maxLength={4}
              value={f.year}
              onChange={set("year", (v) => v.replace(/\D/g, ""))}
              hint={yearHint(f.year)}
            />
          )}
        </Content>
        <BottomActions>
          <Button type="submit" disabled={!valid}>
            가입하기
          </Button>
        </BottomActions>
      </form>
      {sheet === "birth" && (
        <BirthPicker
          initial={f.birth || undefined}
          onClose={() => setSheet(null)}
          onDone={(birth) => {
            setF({ ...f, birth });
            setSheet(null);
          }}
        />
      )}
      {sheet === "consent" && <ConsentSheet health={senior} onClose={() => setSheet(null)} onAgree={submit} />}
    </Screen>
  );
}

function yearHint(year) {
  if (year.length < 4) return null;
  return validYear(year)
    ? { tone: "info", text: `${THIS_YEAR - Number(year)}세` }
    : { tone: "error", text: "출생연도를 다시 확인해 주세요" };
}
