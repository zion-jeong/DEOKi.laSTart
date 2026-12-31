import { Siren } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { confirmAlert } from "../../api/alerts.js";
import Button from "./Button.jsx";

const FRESH_MS = 5 * 60 * 1000; // 오래된 알림은 창으로 띄우지 않고 목록에서만 보여요
const LOW_CLOSE_MS = 10 * 1000;

/*
 * 사용자에게 바로 띄우는 창 (Figma: USR_팝업 넘어짐 · 혈당이 너무 낮아요)
 * 서버가 사용자에게 auto_report(덕이가 넘어짐을 보고 119에 신고함) · glucose_low(저혈당) 알림을 보내면 떠요. [서버 준비 필요]
 */
export default function SeniorAlertPopup({ alerts, reload }) {
  const [closed, setClosed] = useState([]);
  const [now] = useState(() => Date.now());
  const alert = alerts.find(
    (a) =>
      ["auto_report", "glucose_low"].includes(a.alert_type) &&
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
  return alert.alert_type === "auto_report" ? (
    <ReportPopup key={alert.alert_id} alert={alert} onSeen={() => confirm().catch(close)} />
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

// 신고가 됐는지는 서버가 알려 준 대로만 써요
const REPORT_TEXT = {
  sent: "119에 신고했어요.\n보호자에게도 알렸어요.",
  pending: "119에 신고하고 있어요.\n보호자에게도 알렸어요.",
  failed: "119 신고를 보내지 못했어요.\n응급 119를 3초 눌러 주세요.",
};

/** 덕이가 응급으로 판단하면 묻지 않고 신고해요. 여기서는 신고했다고 알리기만 해요 */
function ReportPopup({ alert, onSeen }) {
  const navigate = useNavigate();
  const status = alert.report?.status ?? "pending";
  const failed = status === "failed";
  const open = () => {
    onSeen();
    navigate(failed || !alert.event_id ? "/sos" : `/sos?event=${alert.event_id}&auto=1`);
  };
  return (
    <Frame title={"넘어짐을\n감지했어요"}>
      <p className="text-title2 font-medium whitespace-pre-line text-sos">{REPORT_TEXT[status]}</p>
      <Button variant="danger" onClick={open}>
        {failed ? "응급 119 열기" : "신고 상황 확인"}
      </Button>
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
