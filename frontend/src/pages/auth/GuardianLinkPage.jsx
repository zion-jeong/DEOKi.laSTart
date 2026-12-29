import { Check, Send } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { requestLink } from "../../api/auth.js";
import BottomSheet from "../../components/ui/BottomSheet.jsx";
import Button, { TextButton } from "../../components/ui/Button.jsx";
import { Chips, CodeInput, Heading } from "../../components/ui/controls.jsx";
import { BottomActions, Content, Screen } from "../../components/ui/Screen.jsx";
import TextField from "../../components/ui/TextField.jsx";
import TopBar from "../../components/ui/TopBar.jsx";

const CODE_LENGTH = 6; // 연결 코드 길이. 서버의 LINK_CODE_LENGTH와 같아야 연결돼요
const RELATIONS = ["딸", "아들", "며느리", "사위", "요양보호사", "기타"].map((v) => ({ value: v, label: v }));

/*
 * Figma: COM_보호자 가입 완료 · 돌보는 분 연결
 * 코드 입력 → 관계 고르기 창 → 연결. 서버에는 코드와 관계만 보내요. 시간 안의 코드면 승인 없이 바로 연결돼요 (approved: true).
 * 서버가 approved: false로 주면(지금 서버) 사용자의 승인을 기다린다고 알려요.
 * 가입 직후와 '돌보는 분 추가'에서 함께 써요.
 */
export default function GuardianLinkPage() {
  const navigate = useNavigate();
  const [code, setCode] = useState("");
  const [asking, setAsking] = useState(false); // 관계 고르는 창
  const [error, setError] = useState("");
  const [result, setResult] = useState(null); // 서버가 돌려준 연결

  const goHome = () => navigate("/g/home", { replace: true });

  // 코드가 틀렸거나 시간이 지났으면 창을 닫고 코드 칸 아래에 알려요
  const connect = async (relation) => {
    try {
      const { link } = await requestLink(code, relation);
      setResult(link);
    } catch (failure) {
      setError(failure.message);
      setAsking(false);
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
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (code.length === CODE_LENGTH) setAsking(true);
        }}
        className="flex flex-1 flex-col"
      >
        <Content>
          <Heading title="연결 코드 입력" desc="사용자 앱 > 설정 > 보호자 연결 관리" />
          <div className="flex flex-1 flex-col justify-center pb-3xl">
            <CodeInput
              center
              label="보호자 연결 코드"
              length={CODE_LENGTH}
              value={code}
              onChange={(v) => (setCode(v), setError(""))}
              hint={error ? { tone: "error", text: error } : { text: `사용자 화면의 ${CODE_LENGTH}자리 숫자를 입력해주세요.` }}
            />
          </div>
        </Content>
        <BottomActions>
          <Button type="submit" disabled={code.length !== CODE_LENGTH}>
            연결하기
          </Button>
          <TextButton onClick={goHome}>나중에 하기</TextButton>
        </BottomActions>
      </form>
      {asking && <RelationSheet onClose={() => setAsking(false)} onDone={connect} />}
    </Screen>
  );
}

/** 아래에서 올라오는 창: 나는 그분의 (딸 · 아들 …). 고르면 연결해요 */
function RelationSheet({ onClose, onDone }) {
  const [picked, setPicked] = useState("");
  const [custom, setCustom] = useState("");
  const [busy, setBusy] = useState(false);
  const relation = picked === "기타" ? custom.trim() : picked;

  const submit = async () => {
    setBusy(true);
    await onDone(relation);
  };

  return (
    <BottomSheet onClose={busy ? undefined : onClose} label="나는 그분의">
      <h2 className="mb-lg text-center text-title1 font-bold text-ink">나는 그분의</h2>
      <Chips label="관계" options={RELATIONS} value={picked} onChange={setPicked} wrap />
      {picked === "기타" && (
        <TextField
          className="mt-md"
          aria-label="관계 직접 입력"
          placeholder="예) 손녀"
          maxLength={20}
          value={custom}
          onChange={(e) => setCustom(e.target.value)}
        />
      )}
      <Button className="mt-2xl" disabled={!relation || busy} onClick={submit}>
        {busy ? "연결하는 중" : "확인"}
      </Button>
    </BottomSheet>
  );
}
