import { useNavigate } from "react-router-dom";

import { DeokiLogo } from "../../components/ui/Art.jsx";
import Button from "../../components/ui/Button.jsx";
import { BottomActions, Content, Screen } from "../../components/ui/Screen.jsx";

/* Figma: COM_시작 화면 (647:1306) */
export default function StartPage() {
  const navigate = useNavigate();
  return (
    <Screen>
      <Content className="items-center justify-center">
        <h1 className="sr-only">DEOKi AI</h1>
        <DeokiLogo />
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
