import { Phone } from "lucide-react";
import { useState } from "react";
import { useNavigate, useOutletContext } from "react-router-dom";

import { confirmAlert, fetchAlerts } from "../../api/alerts.js";
import { formatTime } from "../../components/charts/format.js";
import Notice from "../../components/ui/Notice.jsx";
import { Page } from "../../components/ui/Screen.jsx";
import { LoadState } from "../../components/ui/States.jsx";
import { StatusChip } from "../../components/ui/Status.jsx";
import { isEmergency } from "../../hooks/useAlertWatch.js";
import { useLoad } from "../../hooks/useLoad.js";
import { call119 } from "./call119.js";
import { AlertRows } from "../AlertsPage.jsx";
import { autoReported } from "./care.js";
import { careLevelOf } from "./level.js";

const FILTERS = [
  ["all", "전체"],
  ["urgent", "위급"],
  ["glucose", "혈당"],
  ["medicine", "복약"],
];
// alert_type → 거르기 이름. 여기 없는 것(기기 · 연결)은 전체에서만 보여요
const GROUP = {
  emergency: "urgent",
  sos: "urgent",
  sos_canceled: "urgent",
  glucose: "glucose",
  glucose_low: "glucose",
  no_record: "glucose",
  schedule: "medicine",
  done: "medicine",
};
const NAME = { urgent: "위급", glucose: "혈당", medicine: "복약" };

const isUrgentType = (alert) => ["emergency", "sos"].includes(alert.alert_type);

/** 빨간 카드로 보여줄 알림: 확인 안 한 위급 알림이나 위험한 혈당 (서버가 값을 안 주면 알림 종류로 정해요) */
function needsAction(alert) {
  if (alert.confirmed_at) return false;
  if (isEmergency(alert)) return true;
  if (alert.alert_type !== "glucose" && alert.alert_type !== "glucose_low") return false;
  return alert.glucose ? careLevelOf(alert.glucose).status === "danger" : alert.alert_type === "glucose_low";
}

/** 누구의 알림인지 이름을 붙여요. 글에 이미 이름이 있으면 그대로 */
const fullText = ({ senior, message }) => (senior && !message.startsWith(senior.name) ? `${senior.name}님 ${message}` : message);

/*
 * 보호자 알림 (Figma A′: 알림). 확인 안 한 위급 · 혈당 위험은 맨 위 빨간 카드에 바로 할 일이 있고,
 * 나머지는 날짜별 줄로 보여요 (사용자 알림과 같은 모양).
 */
export default function CareAlertsPage() {
  const state = useLoad(fetchAlerts);
  const { reload: reloadBadge } = useOutletContext();
  const navigate = useNavigate();
  const [filter, setFilter] = useState("all");
  const [error, setError] = useState("");

  const confirm = async (alert) => {
    setError("");
    try {
      const { alert: read } = await confirmAlert(alert.alert_id);
      state.setData({ ...state.data, alerts: state.data.alerts.map((a) => (a.alert_id === alert.alert_id ? { ...a, ...read } : a)) });
      await reloadBadge();
      if (isUrgentType(alert)) navigate(`/g/emergency/${alert.alert_id}`); // 처리 완료 화면
    } catch (failure) {
      setError(failure.message);
    }
  };
  const open = (alert) => {
    if (isUrgentType(alert)) navigate(`/g/emergency/${alert.alert_id}`);
    else if (!alert.confirmed_at) confirm(alert);
  };

  return (
    <Page title="알림" back className="pt-md!" gap="gap-[14px]">
      <div role="group" aria-label="알림 종류" className="flex gap-[6px]">
        {FILTERS.map(([key, name]) => (
          <button
            key={key}
            type="button"
            aria-pressed={filter === key}
            onClick={() => setFilter(key)}
            className={`min-h-[40px] cursor-pointer rounded-full px-[14px] text-sub ${
              filter === key ? "bg-share font-bold text-brand-dark" : "border border-card-line font-medium text-muted"
            }`}
          >
            {name}
          </button>
        ))}
      </div>
      {error && <Notice>{error}</Notice>}
      <LoadState state={state}>
        {({ alerts }) => {
          const shown = alerts.filter((a) => filter === "all" || GROUP[a.alert_type] === filter);
          if (shown.length === 0) return <p className="py-[64px] text-center text-body text-muted">받은 알림이 없어요</p>;
          const red = shown.filter(needsAction);
          const rest = shown.filter((a) => !needsAction(a));
          return (
            <>
              {red.map((a) => (
                <UrgentCard key={a.alert_id} alert={a} onOpen={() => open(a)} onConfirm={() => confirm(a)} onError={setError} />
              ))}
              {rest.length > 0 && (
                <div className="-mx-lg -mt-md flex flex-col gap-lg">
                  <AlertRows alerts={rest} onOpen={open} time={formatTime} text={fullText} />
                </div>
              )}
            </>
          );
        }}
      </LoadState>
    </Page>
  );
}

function UrgentCard({ alert, onOpen, onConfirm, onError }) {
  const [opened] = useState(() => Date.now());
  const urgent = isEmergency(alert);
  const phone = alert.senior?.phone;
  const when = opened - new Date(alert.sent_at).getTime() < 5 * 60 * 1000 ? "방금" : formatTime(alert.sent_at);
  const from = alert.source ?? NAME[GROUP[alert.alert_type]];
  const text = (
    <>
      <span className="flex items-center gap-sm text-mini text-muted">
        <StatusChip status="danger">{urgent ? "위급" : undefined}</StatusChip>
        {[when, from].filter(Boolean).join(" · ")}
      </span>
      <span className="text-body font-bold text-sos-pressed">{fullText(alert)}</span>
    </>
  );
  const button = "flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-sm rounded-xl text-sub font-bold";
  const solid = `${button} bg-sos text-white active:bg-sos-pressed`;
  return (
    <article className={`flex flex-col gap-sm rounded-2xl border-[1.5px] bg-sos-soft p-[14px] ${urgent ? "border-sos" : "border-tone-danger"}`}>
      {urgent ? (
        <button type="button" onClick={onOpen} className="flex cursor-pointer flex-col gap-xs text-left">
          {text}
        </button>
      ) : (
        <span className="flex flex-col gap-xs">{text}</span>
      )}
      <span className="flex gap-sm">
        {urgent && autoReported(alert) && (
          <button type="button" className={solid} onClick={onOpen}>
            신고 상황 보기
          </button>
        )}
        {urgent && !autoReported(alert) && (
          <button type="button" className={solid} onClick={() => onError(call119(alert.event_id))}>
            <Phone size={17} aria-hidden /> 119 신고
          </button>
        )}
        {!urgent && phone && (
          <button type="button" className={solid} onClick={() => window.location.assign(`tel:${phone.replace(/\D/g, "")}`)}>
            <Phone size={17} aria-hidden /> 전화하기
          </button>
        )}
        <button type="button" onClick={onConfirm} className={`${button} border-[1.5px] border-sos bg-page text-sos-pressed active:bg-sos-subtle`}>
          확인했어요
        </button>
      </span>
    </article>
  );
}
