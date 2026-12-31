import { Check, Send } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { requestLink, saveRelation } from "../../api/auth.js";
import Button, { TextButton } from "../../components/ui/Button.jsx";
import { CodeInput, Heading, OptionGrid } from "../../components/ui/controls.jsx";
import Notice from "../../components/ui/Notice.jsx";
import { BottomActions, Content, Screen } from "../../components/ui/Screen.jsx";
import TextField from "../../components/ui/TextField.jsx";
import TopBar from "../../components/ui/TopBar.jsx";

const CODE_LENGTH = 6; // 연결 코드 길이. 서버의 LINK_CODE_LENGTH와 같아야 연결돼요
const RELATIONS = ["딸", "아들", "며느리", "사위", "배우자", "손자 · 손녀", "기타"].map((v) => ({ value: v, label: v }));

/*
 * Figma: COM_보호자 가입 완료 · 돌보는 분 연결 → 관계 고르기
 * 코드 입력 → 연결 → 관계 고르기(나중에 해도 돼요). 시간 안의 코드면 승인 없이 바로 연결돼요 (approved: true).
 * 서버가 approved: false로 주면(지금 서버) 관계를 고른 뒤 사용자의 승인을 기다린다고 알려요.
 * 가입 직후와 '돌보는 분 추가'에서 함께 써요.
 */
export default function GuardianLinkPage() {
  const navigate = useNavigate();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [link, setLink] = useState(null); // 서버가 돌려준 연결
  const [waiting, setWaiting] = useState(false);

  const goHome = () => navigate("/g/home", { replace: true });

  const connect = async (e) => {
    e.preventDefault();
    if (code.length !== CODE_LENGTH || busy) return;
    setBusy(true);
    setError("");
    try {
      setLink((await requestLink(code)).link);
    } catch (failure) {
      setError(failure.message);
    }
    setBusy(false);
  };

  if (waiting) {
    return (
      <Screen>
        <TopBar title="돌보는 분 연결" />
        <Content className="items-center justify-center text-center">
          <span className="flex size-[80px] items-center justify-center rounded-full bg-brand-soft text-brand-dark">
            <Send size={34} aria-hidden />
          </span>
          <h2 className="text-title1 font-bold text-ink">연결 요청 완료</h2>
          <p className="text-body text-muted">{link.name}님이 앱에서 승인하면 연결돼요</p>
        </Content>
        <BottomActions>
          <Button onClick={goHome}>확인</Button>
        </BottomActions>
      </Screen>
    );
  }
  if (link) return <RelationStep link={link} onDone={link.approved ? goHome : () => setWaiting(true)} />;

  return (
    <Screen>
      <TopBar title="돌보는 분 연결" />
      <form onSubmit={connect} className="flex flex-1 flex-col">
        <Content>
          <Heading title="연결 코드 입력" desc="사용자 앱 > 설정 > 보호자 연결 관리" />
          <div className="flex flex-1 flex-col justify-center pb-3xl">
            <CodeInput
              center
              label="보호자 연결 코드"
              length={CODE_LENGTH}
              value={code}
              onChange={(v) => (setCode(v), setError(""))}
              hint={error ? { tone: "error", text: error } : { text: `사용자 화면의 ${CODE_LENGTH}자리 숫자를 입력해 주세요` }}
            />
          </div>
        </Content>
        <BottomActions>
          <Button type="submit" disabled={code.length !== CODE_LENGTH || busy}>
            {busy ? "연결하는 중" : "연결하기"}
          </Button>
          <TextButton onClick={goHome}>나중에 하기</TextButton>
        </BottomActions>
      </form>
    </Screen>
  );
}

/** 연결된 다음: 김영희님과 어떤 사이인가요? */
function RelationStep({ link, onDone }) {
  const [picked, setPicked] = useState("");
  const [custom, setCustom] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const relation = picked === "기타" ? custom.trim() : picked;

  const save = async () => {
    setBusy(true);
    setError("");
    try {
      await saveRelation(link.link_id, relation);
      onDone();
    } catch (failure) {
      setError(failure.notReady ? "관계 저장은 아직 준비 중이에요. ‘나중에 하기’를 눌러 주세요." : failure.message);
      setBusy(false);
    }
  };

  return (
    <Screen>
      <TopBar title="관계 고르기" />
      <Content>
        {link.approved && (
          <p role="status" className="flex items-center gap-sm text-body font-medium text-ok-text">
            <Check size={20} aria-hidden /> {link.name}님과 연결됐어요
          </p>
        )}
        <Heading title={`${link.name}님과 어떤 사이인가요?`} desc="보호자 목록에서 이름 옆에 보여요" />
        <OptionGrid label="관계" options={RELATIONS} value={picked} onChange={setPicked} />
        {picked === "기타" && (
          <TextField
            aria-label="관계 직접 입력"
            placeholder="예: 이웃, 요양보호사"
            maxLength={20}
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
          />
        )}
        {error && <Notice>{error}</Notice>}
      </Content>
      <BottomActions>
        <Button disabled={!relation || busy} onClick={save}>
          시작하기
        </Button>
        <TextButton className="text-sub! underline underline-offset-4" onClick={onDone}>
          나중에 하기
        </TextButton>
      </BottomActions>
    </Screen>
  );
}
