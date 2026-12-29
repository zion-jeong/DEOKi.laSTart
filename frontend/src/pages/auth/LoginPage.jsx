import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

import Button from "../../components/ui/Button.jsx";
import { Checkbox, Segmented } from "../../components/ui/controls.jsx";
import { BottomActions, Content, Screen } from "../../components/ui/Screen.jsx";
import TextField from "../../components/ui/TextField.jsx";
import TopBar from "../../components/ui/TopBar.jsx";
import { homePath, isGuardian, isSenior, useAuth } from "../../hooks/useAuth.js";
import { ID_EMPTY, PW_EMPTY, requiredHint } from "./validate.js";

/** 로그인 실패 → 화면 문구 */
function failText({ status, message }) {
  if (status === 400 || status === 401) {
    return "등록되지 않은 아이디이거나 아이디 또는 비밀번호를 잘못 입력했습니다.";
  }
  if (status === 429) return message; // 여러 번 틀려 잠긴 경우는 서버 안내를 그대로 보여줘요
  return "일시적인 오류로 로그인을 할 수 없습니다. 잠시 후 다시 이용해 주세요.";
}

/* Figma: COM_로그인 (사용자 647:62 / 보호자) */
export default function LoginPage() {
  const [params, setParams] = useSearchParams();
  const tab = params.get("role") === "guardian" ? "guardian" : "senior";
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  // TODO(서버): 자동 로그인을 끄면 브라우저를 닫을 때 로그아웃되게 (로그인 API에 remember 값 전달)
  const [autoLogin, setAutoLogin] = useState(true);
  const [error, setError] = useState("");
  const [checked, setChecked] = useState(false); // [로그인]을 눌러 봤는지
  const [busy, setBusy] = useState(false);
  const { login, logout } = useAuth();
  const navigate = useNavigate();

  const submit = async (event) => {
    event.preventDefault();
    setChecked(true);
    setError("");
    if (!username.trim() || !password) return;
    setBusy(true);
    try {
      const user = await login(username.trim(), password);
      // 관리자 계정(역할 없음)은 앱에서 쓰지 않아요. 관리자 화면(/admin)에서 로그인해요
      if (!isSenior(user) && !isGuardian(user)) {
        await logout();
        setError("앱에서 쓸 수 없는 계정이에요");
        return;
      }
      // 고른 탭과 계정 역할이 다르면 로그인을 되돌리고 알려줘요
      if (isSenior(user) !== (tab === "senior")) {
        await logout();
        setError(
          isSenior(user)
            ? "사용자 계정이에요. 위에서 사용자를 골라 주세요"
            : "보호자 계정이에요. 위에서 보호자를 골라 주세요",
        );
        return;
      }
      navigate(homePath(user), { replace: true });
    } catch (failure) {
      setError(failText(failure));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <TopBar title="로그인" back onBack={() => navigate("/start")} />
      <form noValidate onSubmit={submit} className="flex flex-1 flex-col">
        <Content className="pt-2xl!">
          <Segmented
            value={tab}
            onChange={(value) => {
              setParams(value === "guardian" ? { role: value } : {}, { replace: true });
              setError("");
            }}
            options={[
              { value: "senior", label: "사용자" },
              { value: "guardian", label: "보호자" },
            ]}
          />
          <div className="h-xs" />
          <TextField
            label="아이디"
            placeholder="아이디를 입력해 주세요"
            autoComplete="username"
            autoCapitalize="none"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            clearable
            onClear={() => setUsername("")}
            hint={requiredHint(username, `${ID_EMPTY}.`, checked)}
          />
          <TextField
            label="비밀번호"
            type="password"
            placeholder="비밀번호를 입력해 주세요"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            hint={error ? { tone: "error", text: error } : checked && !password ? { tone: "error", text: `${PW_EMPTY}.` } : null}
          />
          <Checkbox checked={autoLogin} onChange={setAutoLogin}>
            자동 로그인
          </Checkbox>
        </Content>
        <BottomActions>
          <Button type="submit" disabled={busy}>
            {busy ? "로그인 중" : "로그인"}
          </Button>
          <div className="flex items-center gap-md text-caption">
            <button
              type="button"
              className="cursor-pointer font-medium text-muted"
              onClick={() => navigate("/find?tab=id")}
            >
              아이디 찾기
            </button>
            <span className="text-line">|</span>
            <button
              type="button"
              className="cursor-pointer font-medium text-muted"
              onClick={() => navigate("/find?tab=pw")}
            >
              비밀번호 찾기
            </button>
          </div>
          <p className="flex gap-sm pt-xs text-body">
            <span className="text-muted">처음이신가요?</span>
            <button
              type="button"
              className="cursor-pointer font-bold text-brand-dark"
              onClick={() => navigate(tab === "guardian" ? "/signup?role=guardian" : "/signup")}
            >
              회원가입
            </button>
          </p>
        </BottomActions>
      </form>
    </Screen>
  );
}
