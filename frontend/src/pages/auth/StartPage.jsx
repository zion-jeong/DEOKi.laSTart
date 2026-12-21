import { useNavigate } from "react-router-dom";
import Button from "../../components/ui/Button.jsx";
import { BottomActions, Content, Screen } from "../../components/ui/Screen.jsx";

/* Figma: COM_시작 화면 (50:2) */
export default function Start() {
  const navigate = useNavigate();
  return (
    <Screen>
      <Content className="items-center justify-center text-center" gap="gap-sm">
        <div
          className="mb-md flex size-[96px] items-center justify-center rounded-full bg-brand-soft text-[44px]"
          aria-hidden
        >
          🤖
        </div>
        <h1 className="text-[28px] leading-[36px] font-bold text-ink">DEOKi AI</h1>
        <p className="text-caption text-muted">Life Care Guardian</p>
      </Content>
      <BottomActions>
        <Button onClick={() => navigate("/login")}>로그인</Button>
        <Button variant="secondary" onClick={() => navigate("/signup")}>
          회원가입
        </Button>
      </BottomActions>
    </Screen>
  );
}
