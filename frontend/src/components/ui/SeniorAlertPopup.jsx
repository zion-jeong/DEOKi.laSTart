import { Siren } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { confirmAlert } from "../../api/alerts.js";
import { useHold } from "../../hooks/useHold.js";
import Button from "./Button.jsx";
import Notice from "./Notice.jsx";

const FRESH_MS = 5 * 60 * 1000; // 오래된 알림은 창으로 띄우지 않고 목록에서만 보여요
const LOW_CLOSE_MS = 10 * 1000;

/*
 * 사용자에게 바로 띄우는 창 (Figma: USR_팝업 넘어짐 · 혈당이 너무 낮아요)
 * 서버가 사용자에게 fall_check(넘어짐 확인) · glucose_low(저혈당) 알림을 보내면 떠요. [서버 준비 필요]
 */
export default function SeniorAlertPopup({ alerts, reload }) {
  const [closed, setClosed] = useState([]);
  const [now] = useState(() => Date.now());
  const alert = alerts.find(
    (a) =>
      ["fall_check", "glucose_low"].includes(a.alert_type) &&
      !a.confirmed_at &&
      !closed.includes(a.alert_id) &&
      new Date(a.sent_at).getTime() > now - FRESH_MS,
  );
  if (!alert) return null;

  const close = () => setClosed((ids) => [...ids, alert.alert_id]);
  const confirm = async () => {
    await confirmAlert(alert.alert_id);
    close();
    reload();
  };
  return alert.alert_type === "fall_check" ? (
    <FallPopup key={alert.alert_id} onFine={confirm} onSos={close} />
  ) : (
    <LowPopup key={alert.alert_id} onDone={confirm} onClose={close} />
  );
}

function Frame({ title, children }) {
  return (
    <div
      className="fixed inset-0 z-50 mx-auto flex max-w-[448px] items-center px-lg"
      role="alertdialog"
      aria-modal="true"
      aria-label={title.replace("\n", " ")}
    >
      <div className="absolute inset-0 bg-dim" />
      <div className="relative flex w-full flex-col items-center gap-lg rounded-2xl border-4 border-sos bg-page px-xl py-[44px] text-center shadow-[0_8px_24px_#00000040]">
        <span className="flex size-[96px] items-center justify-center rounded-full bg-sos-subtle text-sos">
          <Siren size={48} aria-hidden />
        </span>
        <h2 className="text-[2rem] leading-[2.5rem] font-bold whitespace-pre-line text-ink">{title}</h2>
        {children}
      </div>
    </div>
  );
}

function FallPopup({ onFine, onSos }) {
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const { progress, handlers } = useHold(() => {
    onSos();
    navigate("/sos", { state: { send: true } });
  });
  const left = Math.ceil(3 - progress * 3);

  return (
    <Frame title={"넘어짐을\n감지했어요"}>
      <p className="text-title2 font-medium whitespace-pre-line text-sos">
        {progress > 0 ? `손을 떼지 마세요 · ${left}초 더` : "도움이 필요하면 응급 119를\n3초 동안 꾹 누르세요"}
      </p>
      {error && <Notice>{error}</Notice>}
      <div className="flex w-full items-center gap-sm">
        <Button variant="dangerLine" onClick={() => onFine().catch((e) => setError(e.message))}>
          괜찮아요
        </Button>
        <span
          className="w-full rounded-2xl p-[5px]"
          style={{
            background:
              progress > 0
                ? `conic-gradient(var(--color-sos-ring) ${progress * 360}deg, transparent ${progress * 360}deg)`
                : undefined,
          }}
        >
          <Button variant="danger" className="touch-none select-none" {...handlers}>
            응급 119
          </Button>
        </span>
      </div>
    </Frame>
  );
}

function LowPopup({ onDone, onClose }) {
  // 10초 뒤에 스스로 닫혀요. 확인 저장이 안 돼도 창은 닫아요
  useEffect(() => {
    const timer = setTimeout(() => onDone().catch(onClose), LOW_CLOSE_MS);
    return () => clearTimeout(timer);
    // 뜬 뒤 한 번만 재요
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Frame title={"혈당이\n너무 낮아요"}>
      <p className="text-title1 font-medium text-muted">
        사탕이나 주스를
        <br />
        바로 드세요
      </p>
      <p className="text-title2 text-muted">10초 뒤에 사라져요</p>
    </Frame>
  );
}
