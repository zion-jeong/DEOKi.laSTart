// [백엔드 임시 화면] 12-22 백엔드가 생성한 임시 화면이에요. 기능 확인용이라 디자인은 프론트엔드에서 확인 · 수정해 주세요. (코드 10자리, 공유 버튼 대신 복사 · 재발급 아이콘)
import { Check } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { fetchLinkCode } from "../../api/auth.js";
import Button, { TextButton } from "../../components/ui/Button.jsx";
import Notice from "../../components/ui/Notice.jsx";
import { BottomActions, Content, Screen } from "../../components/ui/Screen.jsx";
import { LinkCode } from "../senior/GuardianManagePage.jsx";

/* Figma: COM_회원가입 완료 (사용자) (51:226) — S07, 보호자연결코드 10자리 (복사 · 재발급) */
export default function SignupDonePage() {
  const navigate = useNavigate();
  const [link, setLink] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchLinkCode().then(setLink, (failure) => setError(failure.message));
  }, []);

  const goHome = () => navigate("/home", { replace: true });

  return (
    <Screen>
      <Content className="items-center justify-center text-center" gap="gap-sm">
        <span className="mb-sm flex size-[56px] items-center justify-center rounded-full bg-ok-subtle text-ok-text">
          <Check size={32} strokeWidth={2.5} />
        </span>
        <h1 className="text-title1 font-bold">가입을 마쳤어요</h1>
        <p className="text-muted">보호자에게 내 이름과 이 코드를 알려 주세요</p>
        {error && <Notice>{error}</Notice>}
        {link && <LinkCode className="mt-lg" code={link.code} onChange={(code) => setLink({ code })} />}
      </Content>
      <BottomActions>
        <Button onClick={goHome}>시작하기</Button>
        <TextButton onClick={goHome}>나중에 하기</TextButton>
      </BottomActions>
    </Screen>
  );
}
