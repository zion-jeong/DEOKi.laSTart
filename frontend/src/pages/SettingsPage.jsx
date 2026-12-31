import { useState } from "react";
import { useNavigate } from "react-router-dom";

import ConfirmDialog from "../components/ui/ConfirmDialog.jsx";
import { Row, Section } from "../components/ui/list.jsx";
import { Page } from "../components/ui/Screen.jsx";
import { useAuth } from "../hooks/useAuth.js";
import { version as APP_VERSION } from "../../package.json";

/* 설정 첫 화면 (Figma: 사용자 설정 / 보호자 설정). 두 역할이 같이 쓰고 메뉴만 달라요 */
export default function SettingsPage({ guardian = false }) {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [asking, setAsking] = useState(false);

  const leave = async () => {
    await logout();
    navigate("/start", { replace: true });
  };

  return (
    <Page title="설정" tab={guardian ? "guardian" : "senior"} gap="gap-3xl">
      {guardian ? (
        <Section title="앱 설정">
          <Row to="/g/settings/account" label="개인 설정" />
          <Row to="/g/settings/display" label="화면 설정" />
          <Row to="/g/settings/sound" label="소리 설정" />
        </Section>
      ) : (
        <>
          <Section title="앱 설정">
            <Row to="/settings/display" label="화면 설정" />
            <Row to="/settings/alerts" label="알림 설정" />
            <Row to="/settings/guardians" label="보호자 연결 관리" />
          </Section>
          <Section title="기기 설정">
            <Row to="/settings/devices" label="기기 연결 관리" />
          </Section>
        </>
      )}
      <Section>
        <Row label="앱 버전">{APP_VERSION}</Row>
        <Row to={guardian ? "/g/settings/help" : "/settings/help"} label="도움말" />
        <Row label="로그아웃" onClick={() => setAsking(true)} />
      </Section>

      {asking && (
        <ConfirmDialog
          title="로그아웃할까요?"
          desc={`로그아웃해도 기록과 ${guardian ? "사용자" : "보호자"} 알림\n모두 안전하게 유지돼요.`}
          confirm="로그아웃"
          cancelVariant="cancel"
          variant={guardian ? "danger" : "primary"}
          onConfirm={leave}
          onClose={() => setAsking(false)}
        />
      )}
    </Page>
  );
}
