import { Check, Clock, Droplet, Siren, TriangleAlert, UserPlus } from "lucide-react";
import { useState } from "react";
import { useNavigate, useOutletContext } from "react-router-dom";

import { confirmAlert, fetchAlerts } from "../api/alerts.js";
import { formatTime } from "../components/charts/format.js";
import Notice from "../components/ui/Notice.jsx";
import { Page } from "../components/ui/Screen.jsx";
import { LoadState } from "../components/ui/States.jsx";
import { useLoad } from "../hooks/useLoad.js";
import { dateKeyOf, shiftDay, todayKey } from "./senior/dailyReport.js";
import { formatDateKey } from "./senior/sensorUsage.js";

const RED = { row: "bg-sos-subtle", icon: "bg-sos-soft text-sos", text: "text-sos", dot: "bg-sos" };
const GRAY = { row: "bg-subtle", icon: "bg-fill text-ink", text: "text-ink", dot: "bg-muted" };
const YELLOW = { row: "bg-brand-subtle", icon: "bg-brand-soft text-brand-dark", text: "text-brand-dark", dot: "bg-brand" };

// alert_type → 아이콘과 색
const TYPE = {
  emergency: { icon: Siren, tone: RED },
  sos: { icon: Siren, tone: RED },
  fall_check: { icon: Siren, tone: RED },
  glucose_low: { icon: Droplet, tone: RED },
  sos_canceled: { icon: Check, tone: GRAY },
  glucose: { icon: Droplet, tone: YELLOW },
  no_record: { icon: Droplet, tone: YELLOW },
  schedule: { icon: Clock, tone: GRAY },
  done: { icon: Check, tone: GRAY },
  device: { icon: TriangleAlert, tone: GRAY },
  link_request: { icon: UserPlus, tone: YELLOW },
};
const READ = { row: "bg-page", icon: "bg-fill text-muted", text: "text-muted" };

const dayName = (key) => {
  if (key === todayKey()) return "오늘";
  if (key === shiftDay(todayKey(), -1)) return "어제";
  return formatDateKey(key);
};

/*
 * 알림 목록 (Figma: 알림내역 사용자 647:1228 / 보호자 647:5717)
 * 안 읽은 알림은 색이 있는 줄이고, 누르면 읽음이 돼요. 위급 · 연결 요청은 그 화면으로 이어져요.
 */
export default function AlertsPage({ guardian = false }) {
  const state = useLoad(fetchAlerts);
  const { reload: reloadBadge } = useOutletContext();
  const navigate = useNavigate();
  const [error, setError] = useState("");

  const open = async (alert) => {
    if (guardian && ["emergency", "sos"].includes(alert.alert_type)) {
      navigate(`/g/emergency/${alert.alert_id}`); // 그 화면에서 "확인했어요"를 눌러야 읽음이 돼요
      return;
    }
    setError("");
    try {
      if (!alert.confirmed_at) {
        const { alert: read } = await confirmAlert(alert.alert_id);
        const alerts = state.data.alerts.map((a) => (a.alert_id === alert.alert_id ? { ...a, ...read } : a));
        state.setData({ ...state.data, alerts });
        reloadBadge();
      }
      if (alert.alert_type === "link_request") navigate("/settings/guardians");
    } catch (failure) {
      setError(failure.message);
    }
  };

  return (
    <Page title="알림" back bell={false} className="px-0! pt-0!">
      {error && (
        <div className="p-lg">
          <Notice>{error}</Notice>
        </div>
      )}
      <LoadState state={state}>{({ alerts }) => <List alerts={alerts} onOpen={open} />}</LoadState>
    </Page>
  );
}

function List({ alerts, onOpen }) {
  if (alerts.length === 0) return <p className="py-[64px] text-center text-body text-muted">받은 알림이 없어요</p>;

  const days = [...new Set(alerts.map((a) => dateKeyOf(a.sent_at)))];
  return days.map((day) => (
    <section key={day} className="-mb-lg">
      <h2 className="px-lg pt-lg pb-sm text-caption font-medium text-muted">{dayName(day)}</h2>
      <ul>
        {alerts
          .filter((a) => dateKeyOf(a.sent_at) === day)
          .map((alert) => {
            const { icon: Icon, tone } = TYPE[alert.alert_type] ?? { icon: Clock, tone: GRAY };
            const unread = !alert.confirmed_at;
            const look = unread ? tone : READ;
            const who = alert.senior?.name;
            return (
              <li key={alert.alert_id} className="border-b border-line">
                <button
                  type="button"
                  onClick={() => onOpen(alert)}
                  className={`flex min-h-[79px] w-full cursor-pointer items-center gap-md px-lg py-md text-left ${look.row}`}
                >
                  <span className={`flex size-[40px] shrink-0 items-center justify-center rounded-full ${look.icon}`}>
                    <Icon size={24} aria-hidden />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-xs">
                    <span className={`text-body ${unread ? "font-medium" : ""} ${look.text}`}>
                      {who && `${who}님 · `}
                      {alert.message}
                    </span>
                    <span className="text-caption text-muted">{formatTime(alert.sent_at)}</span>
                  </span>
                  {unread && (
                    <span className={`size-[8px] shrink-0 rounded-full ${look.dot}`}>
                      <span className="sr-only">안 읽음</span>
                    </span>
                  )}
                </button>
              </li>
            );
          })}
      </ul>
    </section>
  ));
}
