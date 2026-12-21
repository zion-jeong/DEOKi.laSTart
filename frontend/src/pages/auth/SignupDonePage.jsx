import { Check } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { fetchLinkCode, renewLinkCode } from "../../api/auth.js";
import Button, { TextButton } from "../../components/ui/Button.jsx";
import Notice from "../../components/ui/Notice.jsx";
import { BottomActions, Content, Screen } from "../../components/ui/Screen.jsx";

const hoursLeft = (expiresAt) => Math.max(0, Math.round((new Date(expiresAt) - Date.now()) / 3600000));

/* Figma: COM_회원가입 완료 (사용자) (51:226) — S07, 보호자 연결 코드 6자리 */
export default function SignupDonePage() {
  const navigate = useNavigate();
  const [link, setLink] = useState(null);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");

  useEffect(() => {
    fetchLinkCode().then(setLink, (failure) => setError(failure.message));
  }, []);

  const renew = () => {
    setError("");
    renewLinkCode().then(setLink, (failure) => setError(failure.message));
  };

  const share = async () => {
    const text = `DEOKi 보호자 연결 코드: ${link.code}\n보호자 앱에서 가입한 뒤 이 숫자 6자리를 입력해 주세요.`;
    try {
      if (navigator.share) await navigator.share({ title: "DEOKi 보호자 연결", text });
      else {
        await navigator.clipboard.writeText(link.code);
        setToast("코드를 복사했어요");
        setTimeout(() => setToast(""), 2000);
      }
    } catch {
      // 공유 창을 그냥 닫은 경우
    }
  };

  const goHome = () => navigate("/home", { replace: true });

  return (
    <Screen>
      <Content className="items-center justify-center text-center" gap="gap-sm">
        <span className="mb-sm flex size-[56px] items-center justify-center rounded-full bg-ok-subtle text-ok-text">
          <Check size={32} strokeWidth={2.5} />
        </span>
        <h1 className="text-title1 font-bold">가입을 마쳤어요</h1>
        <p className="text-muted">보호자에게 이 코드를 알려주세요</p>
        {error && <Notice>{error}</Notice>}
        {link && (
          <>
            <p
              className="mt-lg rounded-2xl bg-brand-soft px-2xl py-md text-[36px] leading-[44px] font-bold tracking-[0.2em] text-brand"
              aria-label={`연결 코드 ${link.code.split("").join(" ")}`}
            >
              {link.code.slice(0, 3)} {link.code.slice(3)}
            </p>
            <p className="text-caption text-brand">{hoursLeft(link.expires_at)}시간 뒤에 바뀌어요</p>
            <TextButton onClick={renew}>새 코드 받기</TextButton>
          </>
        )}
      </Content>
      <BottomActions>
        {toast && <p className="rounded-xl bg-ink px-lg py-sm text-caption text-white">{toast}</p>}
        <Button variant="secondary" disabled={!link} onClick={share}>
          보호자에게 공유하기
        </Button>
        <Button onClick={goHome}>시작하기</Button>
        <TextButton onClick={goHome}>나중에 하기</TextButton>
      </BottomActions>
    </Screen>
  );
}
