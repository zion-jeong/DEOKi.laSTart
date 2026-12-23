// [백엔드 임시 화면] 12-22 백엔드가 생성한 임시 화면이에요. 기능 확인용이라 디자인은 프론트엔드에서 확인 · 수정해 주세요. (사용자 이름 · 코드 10자리 · 관계로 연결 요청, 요청 완료 화면)
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, Send } from "lucide-react";
import { requestLink } from "../../api/auth.js";
import Button, { TextButton } from "../../components/ui/Button.jsx";
import { Heading } from "../../components/ui/controls.jsx";
import { BottomActions, Content, Screen } from "../../components/ui/Screen.jsx";
import TextField from "../../components/ui/TextField.jsx";
import TopBar from "../../components/ui/TopBar.jsx";

const CODE_LENGTH = 10;

/** "1234567890" → "12345 67890" (읽기 쉽게 5자리씩) */
const spaced = (digits) => (digits.length > 5 ? `${digits.slice(0, 5)} ${digits.slice(5)}` : digits);

/*
 * Figma: COM_보호자 가입 완료 · 사용자 연결 (56:215) — S10
 * 사용자 이름 · 보호자연결코드(숫자 10자리) · 관계를 넣어 연결을 요청해요.
 * 사용자가 앱에서 승인하면 연결돼요. 가입 직후와 '사용자 연결관리'에서 함께 써요.
 */
export default function GuardianLinkPage() {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [relation, setRelation] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState("");

  const valid = name.trim() && code.length === CODE_LENGTH && relation.trim();
  const goHome = () => navigate("/g/home", { replace: true });

  const submit = async (e) => {
    e.preventDefault();
    if (!valid || busy) return;
    setBusy(true);
    try {
      const { link } = await requestLink(name.trim(), code, relation.trim());
      setSentTo(link.name);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  };

  if (sentTo) {
    return (
      <Screen>
        <TopBar title="사용자 연결" />
        <Content className="items-center justify-center text-center" gap="gap-sm">
          <span className="mb-sm flex size-[56px] items-center justify-center rounded-full bg-brand-soft text-brand">
            <Send size={28} />
          </span>
          <h1 className="text-title1 font-bold">연결을 요청했어요</h1>
          <p className="text-muted">{sentTo}님이 사용자 앱에서 승인하면 연결돼요</p>
        </Content>
        <BottomActions>
          <Button onClick={goHome}>확인</Button>
        </BottomActions>
      </Screen>
    );
  }

  const change = (setter, value) => {
    setter(value);
    setError("");
  };

  return (
    <Screen>
      <TopBar title="사용자 연결" />
      <form onSubmit={submit} className="flex flex-1 flex-col">
        <Content>
          <p className="flex items-center gap-sm rounded-xl bg-ok-subtle px-lg py-md text-caption font-medium text-ok-text">
            <Check size={16} strokeWidth={3} /> 사용자가 승인하면 혈당과 알림을 함께 볼 수 있어요
          </p>
          <Heading
            title={"사용자 이름과\n연결 코드를 입력해 주세요"}
            desc="연결 코드는 ‘사용자 앱 > 설정 > 보호자 연결관리’에서 볼 수 있어요"
          />
          <TextField
            label="사용자 이름"
            required
            placeholder="사용자가 가입한 이름"
            maxLength={20}
            value={name}
            onChange={(e) => change(setName, e.target.value)}
          />
          <TextField
            label="보호자 연결 코드"
            required
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="12345 67890"
            inputClassName="text-title2 font-bold tracking-[0.1em]"
            value={spaced(code)}
            onChange={(e) => change(setCode, e.target.value.replace(/\D/g, "").slice(0, CODE_LENGTH))}
            hint={error ? { tone: "error", text: error } : { tone: "info", text: "숫자 10자리" }}
          />
          <TextField
            label="사용자와의 관계"
            required
            placeholder="예: 딸, 아들, 요양보호사"
            maxLength={20}
            value={relation}
            onChange={(e) => change(setRelation, e.target.value)}
          />
        </Content>
        <BottomActions>
          <Button type="submit" disabled={!valid || busy}>
            {busy ? "요청하는 중" : "연결 요청하기"}
          </Button>
          <TextButton onClick={goHome}>나중에 하기</TextButton>
        </BottomActions>
      </form>
    </Screen>
  );
}
