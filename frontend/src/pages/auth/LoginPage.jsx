import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

import Button from "../../components/ui/Button.jsx";
import { Checkbox, Segmented } from "../../components/ui/controls.jsx";
import { BottomActions, Content, Screen } from "../../components/ui/Screen.jsx";
import TextField from "../../components/ui/TextField.jsx";
import TopBar from "../../components/ui/TopBar.jsx";
import { homePath, isSenior, useAuth } from "../../hooks/useAuth.js";

/* Figma: COM_로그인 (사용자 50:14 / 보호자 71:254) — S02 · S17 */
export default function LoginPage() {
  const [params, setParams] = useSearchParams();
  const tab = params.get("role") === "guardian" ? "guardian" : "senior";
  // 보호자 화면: 준비 중, 직접 요청 전까지 수정 금지
  const guardianPending = tab === "guardian";
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  // TODO(서버): 자동 로그인을 끄면 브라우저를 닫을 때 로그아웃되게 (로그인 API에 remember 값 전달)
  const [autoLogin, setAutoLogin] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const { login, logout } = useAuth();
  const navigate = useNavigate();

  const submit = async (event) => {
    event.preventDefault();
    // 보호자 화면: 준비 중, 직접 요청 전까지 수정 금지
    if (guardianPending) return;
    setBusy(true);
    setError("");
    try {
      const user = await login(username.trim(), password);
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
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <TopBar title="로그인" back onBack={() => navigate("/start")} />
      <form onSubmit={submit} className="flex flex-1 flex-col">
        <Content>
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
          {/* 보호자 화면: 준비 중, 직접 요청 전까지 수정 금지 */}
          {guardianPending ? (
            <div className="rounded-2xl bg-subtle px-xl py-3xl text-center">
              <p className="text-body text-muted">보호자 로그인은 준비 중이에요.</p>
            </div>
          ) : (
            <>
              <TextField
                label="아이디"
                placeholder="아이디를 입력해 주세요"
                autoComplete="username"
                autoCapitalize="none"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                clearable
                onClear={() => setUsername("")}
              />
              <TextField
                label="비밀번호"
                type="password"
                placeholder="비밀번호를 입력해 주세요"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                hint={error ? { tone: "error", text: error } : null}
              />
              <Checkbox checked={autoLogin} onChange={setAutoLogin}>
                자동 로그인
              </Checkbox>
            </>
          )}
        </Content>
        <BottomActions>
          {/* 보호자 화면: 준비 중, 직접 요청 전까지 수정 금지 */}
          <Button type="submit" disabled={guardianPending || !username || !password || busy}>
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
              className="cursor-pointer font-bold text-brand"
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
