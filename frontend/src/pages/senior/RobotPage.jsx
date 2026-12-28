import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

import { fetchRobot, reconnectRobot, registerRobot } from "../../api/robot.js";
import { DeokiFace } from "../../components/ui/Art.jsx";
import Button from "../../components/ui/Button.jsx";
import { CodeInput } from "../../components/ui/controls.jsx";
import Notice from "../../components/ui/Notice.jsx";
import { ButtonPair, Page } from "../../components/ui/Screen.jsx";
import { LoadState } from "../../components/ui/States.jsx";
import { useLoad } from "../../hooks/useLoad.js";
import { Title } from "./SensorConnectPage.jsx";

const CODE_LENGTH = 6;
const CHECKS = [
  ["로봇 전원 확인", "충전대에 올려 두기"],
  ["집 와이파이 확인", "공유기 불빛 확인"],
  ["다시 연결 누르기", "1분쯤 걸려요"],
];

/* 덕이 로봇 등록 · 연결이 끊겼을 때 (Figma: 덕이 로봇 등록 1 · 2, 덕이 로봇) */
export default function RobotPage() {
  const state = useLoad(fetchRobot);
  if (state.data) return <Reconnect />;
  if (!state.loading && !state.error) return <Register />;
  return (
    <Page title="덕이 로봇" back bell>
      <LoadState state={state}>{() => null}</LoadState>
    </Page>
  );
}

function Register() {
  const navigate = useNavigate();
  const camera = useRef(null);
  const [typing, setTyping] = useState(false);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const register = async (value) => {
    setBusy(true);
    setError("");
    try {
      await registerRobot(value);
      navigate("/settings/devices", { replace: true });
    } catch (failure) {
      setError(failure.message);
      setBusy(false);
    }
  };

  // 사진에서 QR을 읽어요. 읽지 못하면 코드로 입력하게 안내해요
  const readQr = async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    try {
      const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
      const [found] = await detector.detect(await createImageBitmap(file));
      const value = found?.rawValue.match(/\d{6}/)?.[0];
      if (!value) throw new Error();
      setCode(value);
      setTyping(true);
    } catch {
      setError("QR을 읽지 못했어요. 코드로 입력해 주세요.");
    }
  };

  if (typing) {
    return (
      <Page
        title="덕이 로봇 등록"
        back
        onBack={() => setTyping(false)}
        bell
        actions={
          <Button disabled={code.length < CODE_LENGTH || busy} onClick={() => register(code)}>
            등록하기
          </Button>
        }
      >
        <Title desc="로봇 뒤쪽 스티커에 있어요">기기 코드 {CODE_LENGTH}자리</Title>
        <CodeInput
          label="기기 코드"
          length={CODE_LENGTH}
          value={code}
          onChange={(v) => (setCode(v), setError(""))}
          autoFocus
          hint={error ? { tone: "error", text: error } : { text: `숫자 ${CODE_LENGTH}자리를 입력해요` }}
        />
      </Page>
    );
  }

  const canScan = "BarcodeDetector" in window;
  return (
    <Page
      title="덕이 로봇 등록"
      back
      bell
      actions={
        <ButtonPair>
          <Button variant={canScan ? "secondary" : "primary"} onClick={() => setTyping(true)}>
            코드 입력
          </Button>
          {canScan && <Button onClick={() => camera.current.click()}>QR 찍기</Button>}
        </ButtonPair>
      }
    >
      <Title desc="로봇 뒤쪽 QR을 찍거나 기기 코드를 입력해요">우리 집 덕이를 등록해요</Title>
      <div className="flex min-h-[300px] flex-col items-center justify-center gap-2xl rounded-2xl bg-brand-subtle">
        <DeokiFace size={96} />
        <p className="text-sub text-muted">QR은 로봇 뒤쪽에 있어요</p>
      </div>
      <p className="text-sub text-muted">와이파이 연결은 로봇 설치 때 해 둬요</p>
      {error && <Notice>{error}</Notice>}
      <input ref={camera} type="file" accept="image/*" capture="environment" className="hidden" onChange={readQr} />
    </Page>
  );
}

function Reconnect() {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const retry = async () => {
    setBusy(true);
    setError("");
    try {
      await reconnectRobot();
      navigate("/settings/devices", { replace: true });
    } catch (failure) {
      setError(failure.message);
      setBusy(false);
    }
  };
  return (
    <Page
      title="덕이 로봇"
      back
      bell
      actions={
        <Button disabled={busy} onClick={retry}>
          {busy ? "연결하는 중" : "다시 연결"}
        </Button>
      }
    >
      <Title desc="아래 순서대로 확인해 주세요">덕이와 연결이 끊겼어요</Title>
      <ol className="flex flex-col gap-lg rounded-2xl bg-subtle p-lg">
        {CHECKS.map(([title, desc], i) => (
          <li key={title} className="flex items-center gap-md">
            <span className="flex size-[28px] shrink-0 items-center justify-center rounded-full bg-brand-soft text-body font-bold text-brand-dark">
              {i + 1}
            </span>
            <span className="flex flex-col">
              <span className="text-title2 font-bold text-ink">{title}</span>
              <span className="text-sub text-muted">{desc}</span>
            </span>
          </li>
        ))}
      </ol>
      <p className="text-sub text-muted">그래도 안 되면 보호자에게 알려 주세요</p>
      {error && <Notice>{error}</Notice>}
    </Page>
  );
}
