import { Check, Send } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { requestLink } from "../../api/auth.js";
import Button, { TextButton } from "../../components/ui/Button.jsx";
import { Chips, CodeInput, Heading } from "../../components/ui/controls.jsx";
import { BottomActions, Content, Screen } from "../../components/ui/Screen.jsx";
import TextField from "../../components/ui/TextField.jsx";
import TopBar from "../../components/ui/TopBar.jsx";

const CODE_LENGTH = 6; // 연결 코드 길이. 서버의 LINK_CODE_LENGTH와 같아야 연결돼요
const RELATIONS = ["딸", "아들", "며느리", "사위", "요양보호사", "기타"].map((v) => ({ value: v, label: v }));

/*
 * Figma: COM_보호자 가입 완료 · 돌보는 분 연결
 * 서버가 사용자 이름 · 코드 · 관계를 함께 받아요. 시간 안의 코드면 승인 없이 바로 연결돼요 (approved: true).
 * 서버가 approved: false로 주면(지금 서버) 사용자의 승인을 기다린다고 알려요.
 * 가입 직후와 '돌보는 분 추가'에서 함께 써요.
 */
export default function GuardianLinkPage() {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [picked, setPicked] = useState("");
  const [custom, setCustom] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null); // 서버가 돌려준 연결

  const relation = picked === "기타" ? custom.trim() : picked;
  const valid = name.trim() && code.length === CODE_LENGTH && relation;
  const goHome = () => navigate("/g/home", { replace: true });

  const submit = async (e) => {
    e.preventDefault();
    if (!valid || busy) return;
    setBusy(true);
    setError("");
    try {
      const { link } = await requestLink(name.trim(), code, relation);
      setResult(link);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  };

  if (result) {
    return (
      <Screen>
        <TopBar title="돌보는 분 연결" />
        <Content className="items-center justify-center text-center">
          <span className="flex size-[80px] items-center justify-center rounded-full bg-brand-soft text-brand-dark">
            {result.approved ? <Check size={36} aria-hidden /> : <Send size={34} aria-hidden />}
          </span>
          <h2 className="text-title1 font-bold text-ink">{result.approved ? "연결 완료" : "연결 요청 완료"}</h2>
          <p className="text-body text-muted">
            {result.approved ? `이제 ${result.name}님의 혈당과 일정을 볼 수 있어요` : `${result.name}님이 앱에서 승인하면 연결돼요`}
          </p>
        </Content>
        <BottomActions>
          <Button onClick={goHome}>확인</Button>
        </BottomActions>
      </Screen>
    );
  }

  return (
    <Screen>
      <TopBar title="돌보는 분 연결" />
      <form onSubmit={submit} className="flex flex-1 flex-col">
        <Content gap="gap-xl">
          <Heading title={"사용자 앱에 나온\n연결 코드 입력"} desc="사용자 앱 > 설정 > 보호자 연결 관리에서 확인" />
          <CodeInput
            label="보호자 연결 코드"
            length={CODE_LENGTH}
            value={code}
            onChange={(v) => (setCode(v), setError(""))}
            hint={error ? { tone: "error", text: error } : { text: `사용자 앱에 나온 숫자 ${CODE_LENGTH}자리를 3분 안에 입력해요` }}
          />
          <TextField
            label="돌보는 분 이름"
            placeholder="사용자 앱에 가입한 이름"
            maxLength={20}
            value={name}
            onChange={(e) => (setName(e.target.value), setError(""))}
          />
          <div className="flex flex-col gap-sm">
            <p className="text-body font-medium text-ink">나는 그분의</p>
            <Chips label="관계" options={RELATIONS} value={picked} onChange={setPicked} wrap />
            {picked === "기타" && (
              <TextField
                aria-label="관계 직접 입력"
                placeholder="예) 손녀"
                maxLength={20}
                value={custom}
                onChange={(e) => setCustom(e.target.value)}
              />
            )}
          </div>
        </Content>
        <BottomActions>
          <Button type="submit" disabled={!valid || busy}>
            {busy ? "요청하는 중" : "연결하기"}
          </Button>
          <TextButton onClick={goHome}>나중에 하기</TextButton>
        </BottomActions>
      </form>
    </Screen>
  );
}
