import { useState } from "react";
import { useNavigate } from "react-router-dom";

import ConfirmDialog from "../components/ui/ConfirmDialog.jsx";
import { Row, Section } from "../components/ui/list.jsx";
import { Page } from "../components/ui/Screen.jsx";
import { useAuth } from "../hooks/useAuth.js";

const APP_VERSION = "1.0.0";

/* 설정 첫 화면 (사용자). 보호자는 pages/caregiver/CareSettingsPage.jsx */
export default function SettingsPage() {
  const [asking, setAsking] = useState(false);

  return (
    <Page title="설정" tab="senior" gap="gap-3xl">
      <Section title="앱 설정">
        <Row to="/settings/display" label="화면 설정" />
        <Row to="/settings/alerts" label="알림 설정" />
        <Row to="/settings/guardians" label="보호자 연결 관리" />
      </Section>
      <Section title="기기 설정">
        <Row to="/settings/devices" label="기기 연결 관리" />
      </Section>
      <Section>
        <Row label="앱 버전">{APP_VERSION}</Row>
        <Row to="/settings/help" label="도움말" />
        <Row label="로그아웃" onClick={() => setAsking(true)} />
      </Section>

      {asking && <LogoutDialog onClose={() => setAsking(false)} />}
    </Page>
  );
}

export function LogoutDialog({ guardian = false, onClose }) {
  const { logout } = useAuth();
  const navigate = useNavigate();
  return (
    <ConfirmDialog
      title="로그아웃할까요?"
      desc={`로그아웃해도 기록과 ${guardian ? "사용자" : "보호자"} 알림\n모두 안전하게 유지돼요.`}
      confirm="로그아웃"
      cancelVariant="cancel"
      variant={guardian ? "danger" : "primary"}
      onConfirm={async () => {
        await logout();
        navigate("/start", { replace: true });
      }}
      onClose={onClose}
    />
  );
}
