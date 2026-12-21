import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check } from "lucide-react";
import { linkSenior } from "../../api/auth.js";
import Button, { TextButton } from "../../components/ui/Button.jsx";
import { Heading } from "../../components/ui/controls.jsx";
import { BottomActions, Content, Screen } from "../../components/ui/Screen.jsx";
import TopBar from "../../components/ui/TopBar.jsx";
import { useAuth } from "../../hooks/useAuth.js";

/* Figma: COM_보호자 가입 완료 · 사용자 연결 (56:215) — S10 */
export default function GuardianLinkPage() {
  const { check } = useAuth();
  const navigate = useNavigate();
  const [digits, setDigits] = useState(Array(6).fill(""));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const refs = useRef([]);

  const code = digits.join("");

  const put = (i, v) => {
    const only = v.replace(/\D/g, "");
    if (only.length > 1) {
      // 붙여넣기: 여러 자리를 한 번에
      const next = [...digits];
      only
        .slice(0, 6 - i)
        .split("")
        .forEach((c, k) => (next[i + k] = c));
      setDigits(next);
      refs.current[Math.min(i + only.length, 5)]?.focus();
    } else {
      const next = [...digits];
      next[i] = only;
      setDigits(next);
      if (only && i < 5) refs.current[i + 1]?.focus();
    }
    setError("");
  };

  const submit = async () => {
    setBusy(true);
    try {
      await linkSenior(code);
      await check(); // 연결된 사용자 정보를 다시 받아요
      navigate("/g/home", { replace: true });
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <TopBar title="사용자 연결" />
      <Content>
        <p className="flex items-center gap-sm rounded-xl bg-ok-subtle px-lg py-md text-caption font-medium text-ok-text">
          <Check size={16} strokeWidth={3} /> 가입을 마쳤어요. 이제 사용자와 연결해요
        </p>
        <Heading
          title={"사용자 앱에 나온\n숫자 6자리를 입력해 주세요"}
          desc="‘사용자 앱 > 설정 > 보호자 연결관리’에서 볼 수 있어요"
        />
        <div className="flex flex-col gap-sm">
          <p className="text-body font-medium text-ink">보호자 연결 코드</p>
          <div className="flex gap-sm">
            {digits.map((d, i) => (
              <input
                key={i}
                ref={(el) => (refs.current[i] = el)}
                value={d}
                inputMode="numeric"
                autoComplete={i === 0 ? "one-time-code" : "off"}
                aria-label={`${i + 1}번째 숫자`}
                onChange={(e) => put(i, e.target.value)}
                onKeyDown={(e) => e.key === "Backspace" && !d && i > 0 && refs.current[i - 1]?.focus()}
                className={`h-[56px] w-0 flex-1 rounded-xl border-2 text-center text-title1 font-bold text-ink outline-none focus:border-brand ${
                  error ? "border-sos" : "border-line"
                }`}
              />
            ))}
          </div>
          <p className={`text-caption ${error ? "text-sos" : "text-muted"}`}>
            {error || "사용자 앱에 나온 숫자 6자리를 입력해요"}
          </p>
        </div>
      </Content>
      <BottomActions>
        <Button disabled={code.length !== 6 || busy} onClick={submit}>
          {busy ? "연결하는 중" : "연결하기"}
        </Button>
        <TextButton onClick={() => navigate("/g/home", { replace: true })}>나중에 하기</TextButton>
      </BottomActions>
    </Screen>
  );
}
