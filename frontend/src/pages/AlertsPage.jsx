// [백엔드 임시 화면] 12-23 백엔드가 생성한 임시 화면이에요. 기능 확인용이라 디자인은 프론트엔드에서 확인 · 수정해 주세요. (새 화면: 알림 목록, 사용자 · 보호자 공통)
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { confirmAlert, fetchAlerts } from "../api/alerts.js";
import { formatDateTime } from "../components/charts/format.js";
import Button from "../components/ui/Button.jsx";
import Notice from "../components/ui/Notice.jsx";
import { useAuth } from "../hooks/useAuth.js";

const TYPE = {
  emergency: { label: "위급", tone: "bg-sos text-white" },
  sos: { label: "SOS", tone: "bg-sos text-white" },
  sos_canceled: { label: "SOS 취소", tone: "bg-fill text-muted" },
  glucose: { label: "혈당", tone: "bg-brand-soft text-brand" },
  no_record: { label: "미측정", tone: "bg-fill text-ink" },
  link_request: { label: "연결 요청", tone: "bg-brand-soft text-brand" },
};

/*
 * 🔔 알림 목록 (Figma 준비 중이라 기능만 먼저 만든 화면)
 * 사용자: 연결 요청 / 보호자: 위급 · SOS · SOS 취소 · 혈당
 * 휴대폰 알림창 푸시와 확인할 때까지 다시 알림은 다음 단계(웹 푸시)에서 붙어요.
 */
export default function AlertsPage() {
  const { refresh } = useAuth();
  const [alerts, setAlerts] = useState(null);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(
    () =>
      fetchAlerts().then(
        (data) => {
          setAlerts(data.alerts);
          setError("");
        },
        (failure) => setError(failure.message),
      ),
    [],
  );

  useEffect(() => {
    load();
  }, [load]);

  const confirm = async (alertId) => {
    setBusyId(alertId);
    setError("");
    try {
      const { alert } = await confirmAlert(alertId);
      setAlerts((rows) => rows.map((row) => (row.alert_id === alertId ? alert : row)));
      refresh(); // 🔔 개수를 새로 받아요
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusyId(null);
    }
  };

  if (!alerts && !error) return <p className="py-3xl text-center text-body text-muted">알림을 불러오는 중이에요</p>;

  return (
    <main className="flex flex-col gap-md px-lg pt-lg pb-2xl">
      {error && <Notice>{error}</Notice>}
      {alerts?.length === 0 && (
        <p className="rounded-xl bg-fill px-lg py-3xl text-center text-body text-muted">아직 받은 알림이 없어요</p>
      )}
      {alerts?.map((alert) => {
        const type = TYPE[alert.alert_type] ?? { label: alert.alert_type, tone: "bg-fill text-ink" };
        const unread = !alert.confirmed_at;
        return (
          <article
            key={alert.alert_id}
            className={`flex flex-col gap-sm rounded-xl border p-lg ${unread ? "border-brand bg-page" : "border-line bg-subtle"}`}
          >
            <div className="flex items-center justify-between gap-sm">
              <span className={`rounded-lg px-sm py-xs text-caption font-medium ${type.tone}`}>{type.label}</span>
              <span className="text-caption text-muted">{formatDateTime(alert.sent_at)}</span>
            </div>
            <p className={`text-body ${unread ? "font-bold text-ink" : "text-muted"}`}>{alert.message}</p>
            <div className="flex gap-md">
              {alert.alert_type === "link_request" && (
                <Link
                  to="/settings/guardians"
                  className="flex flex-1 items-center justify-center rounded-xl border border-brand px-xl py-md text-body font-medium text-brand"
                >
                  보호자 연결관리로
                </Link>
              )}
              {unread ? (
                <Button size="md" disabled={busyId !== null} onClick={() => confirm(alert.alert_id)}>
                  확인
                </Button>
              ) : (
                <p className="flex-1 py-md text-center text-caption text-muted">확인함</p>
              )}
            </div>
          </article>
        );
      })}
    </main>
  );
}
