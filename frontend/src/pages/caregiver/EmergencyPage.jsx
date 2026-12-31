import { Check, ChevronLeft, Cross, Phone, Siren, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate, useOutletContext, useParams } from "react-router-dom";

import { cancelSos, confirmAlert, fetchAlerts } from "../../api/alerts.js";
import { formatTime } from "../../components/charts/format.js";
import Button from "../../components/ui/Button.jsx";
import ConfirmDialog from "../../components/ui/ConfirmDialog.jsx";
import { Fact } from "../../components/ui/list.jsx";
import Notice from "../../components/ui/Notice.jsx";
import { Page } from "../../components/ui/Screen.jsx";
import { LoadState } from "../../components/ui/States.jsx";
import { useCare } from "../../hooks/useCare.js";
import { useEventProgress } from "../../hooks/useEventProgress.js";
import { useLoad } from "../../hooks/useLoad.js";
import { levelOf, levelText } from "../senior/glucoseText.js";
import { call119 } from "./call119.js";
import { emergencyName } from "./care.js";

// 진행 기록 한 줄의 색과 아이콘. 서버 logs[].kind 값
const LOG = {
  confirmed: { icon: Check, look: "bg-brand-soft text-brand-dark" },
  reported_119: { icon: Phone, look: "bg-sos-soft text-sos" },
  canceled: { icon: X, look: "bg-fill text-ink" },
  done: { icon: Check, look: "bg-ok-subtle text-ok-text" },
};

/* 위급 알림 상세 (Figma A′ 응급 769:409). 상황이 달라도 모양은 하나예요: 머리말 → 요약 카드(처리상태) → 버튼.
   119 신고 버튼은 여기 없고, "신고 상황 확인"에서 접수됐는지 봐요.
   "상황 확인했어요"를 누르면 홈으로 가요. 취소된 뒤에도 신고 상황은 볼 수 있어요 */
export default function EmergencyPage() {
  return <WithAlert view={Detail} />;
}

/* 신고 상황 (Figma A′ 응급: 신고 상황 938:30907). 접수됐는지는 서버가 알려 준 대로만 써요.
   119에 접수되지 않았을 때만 보호자가 직접 신고하는 버튼이 나와요 */
export function ReportStatusPage() {
  return <WithAlert view={ReportStatus} />;
}

function WithAlert({ view: View }) {
  const { alertId } = useParams();
  const watch = useOutletContext();
  const state = useLoad(fetchAlerts);
  const alerts = watch.alerts.length > 0 ? watch.alerts : (state.data?.alerts ?? []);
  const alert = alerts.find((a) => String(a.alert_id) === alertId);

  if (alert) return <View alert={alert} alerts={alerts} reload={watch.reload} />;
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

const cancelAlertOf = (alert, alerts) => alerts.find((a) => a.alert_type === "sos_canceled" && a.event_id && a.event_id === alert.event_id);
/** 신고를 취소한 사람과 시각 → { by: "guardian" | "user", at } | null(취소 안 함) */
function cancelOf(alert, alerts) {
  const log = (alert.logs ?? []).find((l) => l.kind === "canceled");
  if (log) return { by: log.by ?? "user", at: log.at };
  const notice = cancelAlertOf(alert, alerts);
  return notice ? { by: "user", at: notice.sent_at } : null;
}
const hasLog = (alert, kind) => (alert.logs ?? []).some((l) => l.kind === kind);

function usePerson(alert) {
  const { seniors } = useCare();
  return alert.senior ?? (seniors.length === 1 ? seniors[0] : null);
}

function useConfirm(alert, reload) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const confirm = async () => {
    setBusy(true);
    setError("");
    try {
      await confirmAlert(alert.alert_id);
      await reload();
      return true;
    } catch (failure) {
      setError(failure.message);
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, setError, confirm };
}

function Hero({ title, sub, children, onBack }) {
  return (
    <header className="relative flex min-h-[290px] flex-col items-center justify-center gap-sm bg-sos px-lg py-3xl text-center text-white">
      {onBack && (
        <button type="button" aria-label="뒤로" onClick={onBack} className="absolute top-xs left-xs flex size-[48px] cursor-pointer items-center justify-center">
          <ChevronLeft size={26} aria-hidden />
        </button>
      )}
      <span className="flex size-[112px] items-center justify-center rounded-full border-4 border-white bg-black/20">
        <Siren size={56} aria-hidden />
      </span>
      <h1 className="text-[2.75rem] leading-[3.5rem] font-bold">{title}</h1>
      {children}
      <p className="text-body text-white/80">{sub}</p>
    </header>
  );
}

function CallButton({ person }) {
  if (!person?.phone) return null;
  return (
    <Button variant="plain" onClick={() => window.location.assign(`tel:${person.phone.replace(/\D/g, "")}`)}>
      <Phone size={22} aria-hidden /> {person.name}님께 전화
    </Button>
  );
}

/** 처리상태 한 줄. 신고됐는지는 서버가 알려 준 대로만 써요 */
function statusText(alert, canceled, over) {
  if (canceled) return canceled.by === "guardian" ? "대신 취소 처리" : "사용자 취소 처리";
  if (over) return "처리 완료";
  const report = alert.report?.status;
  if (report === "sent") return alert.alert_type === "sos" ? "119 신고됨" : "119 자동 신고됨";
  if (hasLog(alert, "reported_119")) return "119 신고됨";
  if (report === "pending") return "119 접수하는 중";
  if (report === "failed") return "119 접수 안 됨";
  return emergencyName(alert);
}

function Detail({ alert, alerts, reload }) {
  const navigate = useNavigate();
  const { busy, error, confirm } = useConfirm(alert, reload);
  const [asking, setAsking] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30 * 1000);
    return () => clearInterval(timer);
  }, []);

  const person = usePerson(alert);
  const canceled = cancelOf(alert, alerts);
  const logs = alert.logs ?? [];
  const over = Boolean(canceled || alert.confirmed_at) || hasLog(alert, "done");
  const value = alert.glucose;
  const sos = alert.alert_type === "sos";
  // 사용자가 누른 119도, 덕이가 자동으로 한 신고도 아무도 상황을 확인하기 전에만 대신 취소할 수 있어요
  const cancelable = alert.event_id && !over && !hasLog(alert, "confirmed");
  const strip = [...logs];
  if (canceled && !hasLog(alert, "canceled")) {
    const { message, sent_at: at } = cancelAlertOf(alert, alerts);
    strip.push({ kind: "canceled", text: message, at });
  }
  if (alert.confirmed_at && !hasLog(alert, "done")) strip.push({ kind: "done", text: "내가 상황을 확인했어요", at: alert.confirmed_at });

  return (
    <div className="flex min-h-dvh flex-col bg-page">
      <Hero title={sos ? "119 신고" : "위급 알림"} sub={`${formatTime(alert.sent_at)} · ${alert.state ?? agoText(alert.sent_at, now)}`}>
        {sos && person && <p className="text-title2 font-medium">{person.name}님이 119 버튼을 눌렀어요</p>}
      </Hero>
      <main className="flex flex-1 flex-col gap-lg p-lg">
        <dl className="flex flex-col gap-md rounded-2xl border border-card-line p-xl">
          <Fact label="돌보는 분">
            <b className="text-title2">{person ? `${person.name}${person.relation ? ` (${person.relation})` : ""}` : alert.message}</b>
          </Fact>
          {alert.place && <Fact label="위치">{alert.place}</Fact>}
          <Fact label="처리상태">
            <b className={`text-title2 ${over ? "text-muted" : "text-sos"}`}>{statusText(alert, canceled, over)}</b>
          </Fact>
          {value && (
            <Fact label="현재 혈당">
              <span className={levelOf(value).status === "danger" ? "font-bold text-sos" : ""}>
                {value} mg/dL · {levelText(value, true)}
              </span>
            </Fact>
          )}
        </dl>
        {error && <Notice>{error}</Notice>}
        <div className="mt-auto flex flex-col gap-md pb-safe">
          {strip.length > 0 && (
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
          )}
          <div className="flex gap-sm">
            <Button variant="danger" onClick={() => navigate(`/g/emergency/${alert.alert_id}/report`)}>
              신고 상황 확인
            </Button>
            {cancelable && (
              <Button variant="dangerLine" className="text-brand-dark!" onClick={() => setAsking(true)}>
                신고 취소하기
              </Button>
            )}
          </div>
          <CallButton person={person} />
          {alert.confirmed_at ? (
            <Button onClick={() => navigate("/g/home", { replace: true })}>홈으로</Button>
          ) : (
            <Button disabled={busy} onClick={async () => (await confirm()) && navigate("/g/home", { replace: true })}>
              상황 확인했어요
            </Button>
          )}
        </div>
      </main>
      {asking && (
        <ConfirmDialog
          title="신고를 대신 취소할까요?"
          desc={`${person ? `${person.name}님과 ` : ""}통화해서 괜찮은 걸 확인했을 때만 취소해 주세요.\n${
            alert.report?.status === "sent" ? "119에 취소 문자를 보내고, " : ""
          }다른 보호자와 ${person ? `${person.name}님` : "사용자"}에게도 알려요.`}
          confirm="신고 취소"
          cancel="아니요"
          cancelVariant="primary"
          variant="dangerLine"
          onConfirm={async () => {
            await cancelSos(alert.event_id);
            await reload();
            setAsking(false);
          }}
          onClose={() => setAsking(false)}
        />
      )}
    </div>
  );
}

/** 119 신고 한 줄 → [글, 글자 색] */
function reportText({ report, byGuardian, canceled }) {
  if (canceled) return [canceled.at ? `${formatTime(canceled.at)} 취소됨` : "취소됨", "text-muted"];
  if (report?.status === "sent") return [`${formatTime(report.at)} 접수됨`, ""];
  if (byGuardian) return ["보호자가 신고했어요", ""];
  if (report?.status === "pending") return ["접수하는 중", ""];
  if (report?.status === "failed") return ["접수하지 못했어요", "text-sos"];
  return ["아직 접수되지 않았어요", "text-sos"];
}

function ReportStatus({ alert, alerts, reload }) {
  const navigate = useNavigate();
  const { busy, error, setError, confirm } = useConfirm(alert, reload);
  const progress = useEventProgress(alert.event_id);
  const person = usePerson(alert);
  const canceled = progress?.canceled ?? cancelOf(alert, alerts);
  const byGuardian = progress?.reported_119 || hasLog(alert, "reported_119");
  const report = progress?.report ?? alert.report;
  const [text, color] = reportText({ report, byGuardian, canceled });
  const over = Boolean(canceled || alert.confirmed_at) || hasLog(alert, "done");
  const needsCall = !over && !byGuardian && !["sent", "pending"].includes(report?.status);
  // 취소한 분 이름: 본인이면 돌보는 분, 보호자면 서버가 알려 준 이름
  const canceler = canceled && (canceled.by === "guardian" ? canceled.name : (canceled.name ?? person?.name));

  return (
    <div className="flex min-h-dvh flex-col bg-page">
      <Hero
        title="신고 상황"
        sub={
          canceled?.at
            ? `${formatTime(alert.sent_at)} ${report?.status === "sent" ? "접수" : "신고"} · ${formatTime(canceled.at)} 취소됨`
            : `${formatTime(alert.sent_at)} · ${report?.status === "sent" && alert.alert_type !== "sos" ? "119 자동 접수됨" : emergencyName(alert)}`
        }
        onBack={() => navigate(-1)}
      />
      <main className="flex flex-1 flex-col gap-lg p-lg">
        <dl aria-live="polite" className="flex flex-col gap-md rounded-2xl border border-card-line p-xl">
          <Fact label="119 신고">
            <b className={`text-title2 ${color}`}>{text}</b>
          </Fact>
          {report?.status === "sent" && report.address && <Fact label="보낸 위치">{report.address}</Fact>}
          {canceler && (
            <Fact label="취소한 분">
              <b>
                {canceler}
                {canceled.by === "user" ? " (본인)" : canceled.is_me ? " (나)" : ""}
              </b>
            </Fact>
          )}
          {canceled && progress?.guardians.length > 1 && <Fact label="다른 보호자">취소 알림 보냈어요</Fact>}
          {!canceled &&
            progress?.guardians.map((g) => (
              <Fact key={g.name} label={g.level === "primary" ? `${g.name} (주보호자)` : g.name}>
                {g.confirmed_at ? <b className="text-ok-text">{formatTime(g.confirmed_at)} 확인했어요</b> : "확인 기다리는 중"}
              </Fact>
            ))}
        </dl>
        {error && <Notice>{error}</Notice>}
        <div className="mt-auto flex flex-col gap-md pb-safe">
          {needsCall && (
            <Button variant="danger" onClick={() => setError(call119(alert.event_id, reload))}>
              <Cross size={22} aria-hidden /> 119 신고
            </Button>
          )}
          <CallButton person={person} />
          {alert.confirmed_at ? (
            <Button onClick={() => navigate("/g/home", { replace: true })}>홈으로</Button>
          ) : (
            <Button disabled={busy} onClick={async () => (await confirm()) && navigate("/g/home", { replace: true })}>
              상황 확인했어요
            </Button>
          )}
        </div>
      </main>
    </div>
  );
}
