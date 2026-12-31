import { Check, Nfc } from "lucide-react";
import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

import { registerSensor, SENSOR_CONNECT_URL } from "../../api/sensor.js";
import { useSensor } from "../../hooks/useSensor.js";
import Button from "../../components/ui/Button.jsx";
import { CardRow } from "../../components/ui/list.jsx";
import Notice from "../../components/ui/Notice.jsx";
import { ButtonPair, Page } from "../../components/ui/Screen.jsx";

const DEVICES = [
  { name: "케어센스 에어", desc: "아이센스 · 연속혈당측정기" },
  { name: "덱스콤 G7", desc: "Dexcom · 연속혈당측정기" },
];
const READS = ["혈당 값", "측정 시각", "센서 사용 기간"];

/*
 * 혈당측정기 연결 (Figma: 고르기 → 허용 → 완료)
 * 계정 로그인은 앱 안에서 받지 않고 측정기 회사의 로그인 화면으로 보내요 (비밀번호를 우리가 받지 않게).
 * 서버가 연동을 마치면 ?connected=1을 붙여 이 화면으로 돌려보내요.
 */
export default function SensorConnectPage() {
  const navigate = useNavigate();
  const sensor = useSensor();
  const [params] = useSearchParams();
  const [device, setDevice] = useState(null);
  const [done, setDone] = useState(params.get("connected") === "1");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const connect = async () => {
    setBusy(true);
    setError("");
    try {
      await registerSensor();
      sensor.reload();
      setDone(true);
    } catch (failure) {
      // 아직 허용한 적이 없으면 측정기 회사 로그인 화면으로 가요
      if (failure.status === 409) {
        window.location.assign(SENSOR_CONNECT_URL);
        return;
      }
      setError(failure.message);
    }
    setBusy(false);
  };

  if (done) {
    return (
      <Page
        title="혈당측정기 연결"
        actions={<Button onClick={() => navigate("/settings/devices", { replace: true })}>확인</Button>}
      >
        <section className="flex flex-1 flex-col items-center justify-center gap-lg text-center">
          <span className="flex size-[120px] items-center justify-center rounded-full bg-ok-soft text-ink">
            <Check size={52} strokeWidth={1.75} aria-hidden />
          </span>
          <h2 className="text-large font-bold text-ink">연결 완료</h2>
          <p className="text-body text-muted">혈당이 자동으로 들어와요</p>
        </section>
      </Page>
    );
  }

  if (device) {
    return (
      <Page
        title="혈당측정기 연결"
        back
        onBack={() => setDevice(null)}
        actions={
          <ButtonPair>
            <Button variant="secondary" onClick={() => setDevice(null)}>
              취소
            </Button>
            <Button disabled={busy} onClick={connect}>
              허용
            </Button>
          </ButtonPair>
        }
      >
        <Title desc={`${device} 계정에서 아래 정보를 가져와요`}>DEOKi가 혈당을 읽어도 될까요?</Title>
        <ul className="flex flex-col gap-md rounded-2xl bg-subtle p-lg">
          {READS.map((text) => (
            <li key={text} className="flex items-center gap-md text-title2 font-medium text-ink">
              <Check size={20} aria-hidden />
              {text}
            </li>
          ))}
        </ul>
        <p className="text-sub text-muted">
          로그인은 측정기 회사 화면에서 해요. DEOKi는 비밀번호를 받지 않아요.
          <br />
          연결은 언제든 바꿀 수 있어요
        </p>
        {error && <Notice>{error}</Notice>}
      </Page>
    );
  }

  return (
    <Page title="혈당측정기 연결" back>
      <Title desc="고르면 그 회사 계정으로 연결해요">쓰시는 측정기를 골라 주세요</Title>
      {DEVICES.map((d) => (
        <CardRow key={d.name} icon={Nfc} title={d.name} desc={d.desc} onClick={() => setDevice(d.name)} />
      ))}
      <p className="text-sub text-muted">측정기가 없으면 혈당을 직접 입력해도 돼요</p>
    </Page>
  );
}

export function Title({ children, desc }) {
  return (
    <div className="flex flex-col gap-md pt-xs">
      <h2 className="text-[1.5rem] leading-[2rem] font-bold text-ink">{children}</h2>
      {desc && <p className="text-body text-muted">{desc}</p>}
    </div>
  );
}
