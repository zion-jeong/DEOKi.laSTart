import { Check, Cross, Phone, Siren, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate, useOutletContext, useParams } from "react-router-dom";

import { confirmAlert, fetchAlerts, recordCall119 } from "../../api/alerts.js";
import { formatTime } from "../../components/charts/format.js";
import Button from "../../components/ui/Button.jsx";
import { Fact } from "../../components/ui/list.jsx";
import Notice from "../../components/ui/Notice.jsx";
import { Page } from "../../components/ui/Screen.jsx";
import { LoadState } from "../../components/ui/States.jsx";
import { useCare } from "../../hooks/useCare.js";
import { useLoad } from "../../hooks/useLoad.js";
import { levelOf, levelText } from "../senior/glucoseText.js";
import { emergencyName } from "./care.js";

// 진행 기록 한 줄의 색과 아이콘. 서버 logs[].kind 값
const LOG = {
  confirmed: { icon: Check, look: "bg-brand-soft text-brand-dark" },
  reported_119: { icon: Phone, look: "bg-sos-soft text-sos" },
  canceled: { icon: X, look: "bg-fill text-ink" },
  done: { icon: Check, look: "bg-ok-subtle text-ok-text" },
};

/* 위급 알림 상세 (Figma: SOS 요청 · 위급 알림 · 119 신고됨 · 사용자 취소) */
export default function EmergencyPage() {
  const { alertId } = useParams();
  const watch = useOutletContext();
  const state = useLoad(fetchAlerts);
  const alerts = watch.alerts.length > 0 ? watch.alerts : (state.data?.alerts ?? []);
  const alert = alerts.find((a) => String(a.alert_id) === alertId);

  if (alert) return <Detail alert={alert} alerts={alerts} reload={watch.reload} />;
  return (
    <Page title="위급 알림" back>
      <LoadState state={state}>{() => <Notice>알림을 찾지 못했어요. 이미 지난 알림일 수 있어요.</Notice>}</LoadState>
    </Page>
  );
}

function agoText(from, now) {
  const minutes = Math.floor((now - new Date(from).getTime()) / 60000);
  if (minutes < 1) return "방금";
  if (minutes < 60) return `${minutes}분 전`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)}시간 전`;
  return `${Math.floor(minutes / (24 * 60))}일 전`;
}

function Detail({ alert, alerts, reload }) {
  const { seniors } = useCare();
  const navigate = useNavigate();
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30 * 1000);
    return () => clearInterval(timer);
  }, []);

  const person = alert.senior ?? (seniors.length === 1 ? seniors[0] : null);
  const canceled = alerts.find((a) => a.alert_type === "sos_canceled" && a.event_id && a.event_id === alert.event_id);
  const logs = alert.logs ?? [];
  const reported = logs.some((l) => l.kind === "reported_119");
  const over = Boolean(canceled) || logs.some((l) => l.kind === "done");
  const value = alert.glucose;
  const strip =
    logs.length > 0 ? logs : canceled ? [{ kind: "canceled", text: canceled.message, at: canceled.sent_at }] : [];

  let status = alert.state ?? emergencyName(alert);
  if (reported) status = "119 신고됨";
  if (canceled) status = "사용자 취소 처리";

  const confirm = async () => {
    setBusy(true);
    setError("");
    try {
      if (!alert.confirmed_at) {
        await confirmAlert(alert.alert_id);
        await reload();
      }
      navigate("/g/home", { replace: true });
    } catch (failure) {
      setError(failure.message);
      setBusy(false);
    }
  };
  const call119 = () => {
    if (alert.event_id) recordCall119(alert.event_id).then(reload, () => {}); // 기록이 안 돼도 전화는 걸려요
    window.location.assign("tel:119");
  };

  return (
    <div className="flex min-h-dvh flex-col bg-page">
      <header className="flex min-h-[290px] flex-col items-center justify-center gap-sm bg-sos px-lg py-3xl text-center text-white">
        <span className="flex size-[72px] items-center justify-center rounded-full bg-white/25">
          <Siren size={38} aria-hidden />
        </span>
        <h1 className="text-display font-bold">{emergencyName(alert)}</h1>
        <p className="text-title2">
          {formatTime(alert.sent_at)} · {agoText(alert.sent_at, now)}
        </p>
      </header>
      <main className="flex flex-1 flex-col gap-lg p-lg">
        <dl className="flex flex-col gap-md rounded-2xl border border-line p-xl">
          <Fact label="돌보는 분">
            <b>{person ? `${person.name} (${person.relation})` : alert.message}</b>
          </Fact>
          {alert.place && <Fact label="위치">{alert.place}</Fact>}
          <Fact label="상태">
            <b className={over ? "" : "text-sos"}>{status}</b>
          </Fact>
          {value && (
            <Fact label="현재 혈당">
              <span className={levelOf(value).status === "danger" ? "font-bold text-sos" : ""}>
                {value} mg/dL · {levelText(value, true)}
              </span>
            </Fact>
          )}
        </dl>
        <ul className="flex flex-col gap-sm" aria-label="진행 상황">
          {strip.map((log) => {
            const { icon: Icon, look } = LOG[log.kind] ?? LOG.canceled;
            return (
              <li key={`${log.kind}${log.at}`} className={`flex items-center gap-md rounded-xl px-lg py-md ${look}`}>
                <Icon size={20} className="shrink-0" aria-hidden />
                <span className="min-w-0 flex-1 text-body font-medium">{log.text}</span>
                <span className="shrink-0 text-caption">{formatTime(log.at)}</span>
              </li>
            );
          })}
        </ul>
        {error && <Notice>{error}</Notice>}
        <div className="mt-auto flex flex-col gap-md pb-safe">
          <Button
            variant="danger"
            disabled={over || reported}
            className="disabled:bg-fill! disabled:text-ink-disabled! disabled:opacity-100!"
            onClick={call119}
          >
            <Cross size={22} aria-hidden /> {reported ? "119 신고됨" : "119 신고"}
          </Button>
          {person?.phone && (
            <Button variant="plain" onClick={() => window.location.assign(`tel:${person.phone.replace(/\D/g, "")}`)}>
              <Phone size={22} aria-hidden /> {person.name}님께 전화
            </Button>
          )}
          <Button variant="solid" disabled={busy} onClick={confirm}>
            확인했어요
          </Button>
        </div>
      </main>
    </div>
  );
}
