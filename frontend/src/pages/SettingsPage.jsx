import { useState } from "react";
import { useNavigate } from "react-router-dom";

import ConfirmDialog from "../components/ui/ConfirmDialog.jsx";
import Drawer from "../components/ui/Drawer.jsx";
import { Row, Section } from "../components/ui/list.jsx";
import { SENIOR_DRAWER } from "../components/ui/menus.js";
import { Page } from "../components/ui/Screen.jsx";
import { useAuth } from "../hooks/useAuth.js";

const APP_VERSION = "1.0.0";

/* 설정 첫 화면 (Figma: 사용자 설정 / 보호자 설정). 두 역할이 같이 쓰고 메뉴만 달라요 */
export default function SettingsPage({ guardian = false }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [asking, setAsking] = useState(false);

  const leave = async () => {
    await logout();
    navigate("/start", { replace: true });
  };

  return (
    <Page
      title="설정"
      bell
      tab={guardian ? "guardian" : "senior"}
      gap="gap-3xl"
      onMenu={guardian ? undefined : () => setMenuOpen(true)}
    >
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
      {!guardian && (
        <Drawer
          open={menuOpen}
          onClose={() => setMenuOpen(false)}
          items={SENIOR_DRAWER}
          profile={{
            name: user.name || user.username,
            sub: user.guardian_count === undefined ? "사용자" : `사용자 · 보호자 ${user.guardian_count}명 연결`,
          }}
          onLogout={() => {
            setMenuOpen(false);
            setAsking(true);
          }}
        />
      )}
    </Page>
  );
}
