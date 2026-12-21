import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

import { checkUsername, findUsername, resetPassword, verifyIdentity } from "../../api/auth.js";
import Button, { TextButton } from "../../components/ui/Button.jsx";
import { Heading, UnderlineTabs } from "../../components/ui/controls.jsx";
import { BottomActions, Content, Screen } from "../../components/ui/Screen.jsx";
import TextField from "../../components/ui/TextField.jsx";
import TopBar from "../../components/ui/TopBar.jsx";
import { ID_RULE, PW_RULE, formatPhone, pw2Hint, pwHint } from "./validate.js";

/*
 * Figma: 아이디 · 비밀번호 찾기
 *  아이디: S11 입력 (72:447) → S12 결과 (72:482)
 *  비밀번호: S13 아이디 확인 (72:508) → S14 본인 확인 (73:491) → S15 새 비밀번호 (72:542)
 */
export default function FindAccountPage() {
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "pw" ? "pw" : "id";
  const navigate = useNavigate();

  return (
    <Screen>
      <TopBar title="아이디 · 비밀번호 찾기" back onBack={() => navigate("/login")} />
      <div className="px-2xl">
        <UnderlineTabs
          value={tab}
          onChange={(value) => setParams({ tab: value }, { replace: true })}
          options={[
            { value: "id", label: "아이디 찾기" },
            { value: "pw", label: "비밀번호 찾기" },
          ]}
        />
      </div>
      {tab === "id" ? <FindId key="id" onPw={() => setParams({ tab: "pw" })} /> : <FindPw key="pw" />}
    </Screen>
  );
}

const loginPath = (role) => (role && role !== "senior" ? "/login?role=guardian" : "/login");
const errorHint = (error) => (error ? { tone: "error", text: error } : null);

/** 버튼을 누르면 서버에 묻고, 실패 문구를 보여주는 작은 도우미 */
function useAsk() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const ask = async (job) => {
    setBusy(true);
    setError("");
    try {
      await job();
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, setError, ask };
}

function FindId({ onPw }) {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [result, setResult] = useState(null);
  const { busy, error, setError, ask } = useAsk();

  if (result) {
    return (
      <>
        <Content className="pt-2xl">
          <div className="flex flex-col items-center gap-sm rounded-2xl bg-subtle px-xl py-2xl text-center">
            <p className="text-muted">{result.name}님의 아이디는</p>
            <p className="text-[28px] leading-[36px] font-bold tracking-wide">{result.masked_username}</p>
            <p className="text-caption text-muted">가입일 {result.joined_at.replaceAll("-", ".")}</p>
          </div>
        </Content>
        <BottomActions>
          <Button onClick={() => navigate(loginPath(result.role))}>로그인하러 가기</Button>
          <TextButton onClick={onPw}>비밀번호 찾기</TextButton>
        </BottomActions>
      </>
    );
  }

  return (
    <>
      <Content className="pt-2xl">
        <Heading title={"가입할 때 넣은 정보를\n입력해 주세요"} />
        <TextField
          label="이름"
          required
          placeholder="이름"
          value={name}
          onChange={(event) => (setName(event.target.value), setError(""))}
        />
        <TextField
          label="휴대폰 번호"
          required
          inputMode="numeric"
          placeholder="010-0000-0000"
          value={phone}
          onChange={(event) => (setPhone(formatPhone(event.target.value)), setError(""))}
          hint={errorHint(error)}
        />
      </Content>
      <BottomActions>
        <Button
          disabled={!name || phone.length < 12 || busy}
          onClick={() => ask(async () => setResult(await findUsername(name.trim(), phone)))}
        >
          아이디 찾기
        </Button>
      </BottomActions>
    </>
  );
}

function FindPw() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [username, setUsername] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const { busy, error, setError, ask } = useAsk();

  if (step === 1) {
    const next = () =>
      ask(async () => {
        const { available } = await checkUsername(username);
        if (available) throw new Error("가입되지 않은 아이디예요");
        setStep(2);
      });
    return (
      <>
        <Content className="pt-2xl">
          <Heading title={"비밀번호를 찾을\n아이디를 입력해 주세요"} />
          <TextField
            label="아이디"
            required
            autoCapitalize="none"
            placeholder="아이디를 입력해 주세요"
            value={username}
            onChange={(event) => (setUsername(event.target.value.toLowerCase()), setError(""))}
            hint={errorHint(error)}
          />
        </Content>
        <BottomActions>
          <Button disabled={!ID_RULE.test(username) || busy} onClick={next}>
            다음
          </Button>
        </BottomActions>
      </>
    );
  }

  if (step === 2) {
    const next = () =>
      ask(async () => {
        const result = await verifyIdentity(username, name.trim(), phone);
        setToken(result.token);
        setStep(3);
      });
    return (
      <>
        <Content className="pt-2xl">
          <Heading title={"본인 확인을 위해\n정보를 입력해 주세요"} />
          <TextField
            label="이름"
            required
            placeholder="이름"
            value={name}
            onChange={(event) => (setName(event.target.value), setError(""))}
          />
          <TextField
            label="휴대폰 번호"
            required
            inputMode="numeric"
            placeholder="010-0000-0000"
            value={phone}
            onChange={(event) => (setPhone(formatPhone(event.target.value)), setError(""))}
            hint={errorHint(error)}
          />
        </Content>
        <BottomActions>
          <Button disabled={!name || phone.length < 12 || busy} onClick={next}>
            다음
          </Button>
        </BottomActions>
      </>
    );
  }

  const save = () =>
    ask(async () => {
      await resetPassword(token, password);
      navigate("/login", { replace: true });
    });

  return (
    <>
      <Content className="pt-2xl">
        <Heading title={"새 비밀번호를\n만들어 주세요"} desc="8자 이상, 영문과 숫자를 섞어 주세요" />
        <TextField
          label="새 비밀번호"
          required
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          hint={pwHint(password)}
        />
        <TextField
          label="새 비밀번호 다시 입력"
          required
          type="password"
          autoComplete="new-password"
          value={password2}
          onChange={(event) => setPassword2(event.target.value)}
          hint={pw2Hint(password, password2) ?? errorHint(error)}
        />
      </Content>
      <BottomActions>
        <Button disabled={!PW_RULE.test(password) || password !== password2 || busy} onClick={save}>
          비밀번호 바꾸기
        </Button>
      </BottomActions>
    </>
  );
}
