import { Check } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { fetchLinkCode } from "../../api/auth.js";
import { fetchHealth } from "../../api/profile.js";
import Button, { TextButton } from "../../components/ui/Button.jsx";
import LinkCode from "../../components/ui/LinkCode.jsx";
import { BottomActions, Content, Screen } from "../../components/ui/Screen.jsx";
import { LoadState } from "../../components/ui/States.jsx";
import { isSenior, useAuth } from "../../hooks/useAuth.js";
import { useLoad } from "../../hooks/useLoad.js";

/*
 * Figma: COM_회원가입 완료 → 보호자 연결 코드(사용자) → 건강 정보
 * 보호자는 환영 화면에서 바로 "돌보는 분 연결하기"로 가요.
 */
export default function SignupDonePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const senior = isSenior(user);
  const [showCode, setShowCode] = useState(false);

  if (showCode) return <CodeStep />;
  return (
    <Screen>
      <Content className="items-center justify-center text-center">
        <span className="flex size-[80px] items-center justify-center rounded-full bg-brand-soft text-brand-dark">
          <Check size={36} aria-hidden />
        </span>
        <span
          className={`rounded-full px-md py-xs text-caption font-medium ${senior ? "bg-brand-soft text-brand-dark" : "bg-ok-soft text-ink"}`}
        >
          {senior ? "사용자" : "보호자"}
        </span>
        <h1 className="text-title1 font-bold text-ink">{user.name}님, 환영해요!</h1>
      </Content>
      <BottomActions>
        <Button onClick={() => (senior ? setShowCode(true) : navigate("/link", { replace: true }))}>
          {senior ? "시작하기" : "돌보는 분 연결하기"}
        </Button>
      </BottomActions>
    </Screen>
  );
}

function CodeStep() {
  const navigate = useNavigate();
  const state = useLoad(fetchLinkCode);

  // 건강 정보를 저장할 수 있으면 이어서 물어보고, 아니면 바로 처음 화면으로
  const next = () =>
    fetchHealth().then(
      () => navigate("/my/health?first=1", { replace: true }),
      () => navigate("/home", { replace: true }),
    );

  return (
    <Screen>
      <Content className="items-center pt-[72px]! text-center">
        <h1 className="text-large font-bold text-ink">보호자 연결 코드</h1>
        <p className="mb-2xl text-body text-muted">보호자에게 내 이름과 이 코드를 알려 주세요</p>
        <LoadState state={state}>{({ code }) => <LinkCode code={code} onChange={(c) => state.setData({ code: c })} />}</LoadState>
      </Content>
      <BottomActions>
        <Button onClick={next}>시작하기</Button>
        <TextButton onClick={() => navigate("/home", { replace: true })}>나중에 하기</TextButton>
      </BottomActions>
    </Screen>
  );
}
