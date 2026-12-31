import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { fetchAlertSettings, saveAlertSettings } from "../api/profile.js";
import ConfirmDialog from "../components/ui/ConfirmDialog.jsx";
import { Segments, Toggle } from "../components/ui/controls.jsx";
import { Card, MenuRow } from "../components/ui/list.jsx";
import Notice from "../components/ui/Notice.jsx";
import { Page } from "../components/ui/Screen.jsx";
import { SensorButton } from "../components/ui/SensorConnect.jsx";
import { LoadState } from "../components/ui/States.jsx";
import { useAuth } from "../hooks/useAuth.js";
import { useDisplay } from "../hooks/useDisplay.js";
import { useLoad } from "../hooks/useLoad.js";
import { useSave } from "../hooks/useSave.js";

const APP_VERSION = "1.0.0";
const SIZES = [
  { value: false, label: "보통" },
  { value: true, label: "크게" },
];

/* 설정 (Figma 01 · 02 A′: 화면 · 알림 · 관리 · 앱 정보 카드). 사용자와 보호자는 관리 메뉴만 달라요 */
export default function SettingsPage({ guardian = false }) {
  const { large, dark, hideBot, change } = useDisplay();
  const [asking, setAsking] = useState(false);

  return (
    <Page title="설정" tab={guardian ? "guardian" : "senior"} left={!guardian && <SensorButton />} gap="gap-sm">
      <Title>화면</Title>
      <Card className="gap-md">
        <Toggle plain label="야간 모드" desc="어두운 화면으로 보기" checked={dark} onChange={(on) => change({ dark: on })} />
        {guardian && (
          <Toggle
            plain
            label="덕이 버튼 숨기기"
            desc="화면에 떠 있는 덕이 버튼 안 보이기"
            checked={hideBot}
            onChange={(on) => change({ hideBot: on })}
          />
        )}
        <div className="flex min-h-[48px] flex-wrap items-center justify-between gap-x-lg gap-y-sm">
          <span className="text-body font-medium text-ink">글자 크기</span>
          <Segments small label="글자 크기" options={SIZES} value={large} onChange={(on) => change({ large: on })} />
        </div>
      </Card>
      <Title>알림</Title>
      <Card>
        <AlertToggles guardian={guardian} />
      </Card>
      <Title>관리</Title>
      <Card className="py-xs!">
        {guardian ? (
          <>
            <MenuRow to="/g/settings/account" label="개인정보 관리" />
            <MenuRow to="/g/settings/roles" label="보호자 권한 설정" />
          </>
        ) : (
          <>
            <MenuRow to="/settings/guardians" label="보호자 연결 관리" />
            <MenuRow to="/settings/devices" label="기기 연결 관리" />
          </>
        )}
      </Card>
      <Title>앱 정보</Title>
      <Card className="py-xs!">
        <MenuRow label="앱 버전" note={APP_VERSION} />
        <MenuRow to={guardian ? "/g/settings/help" : "/settings/help"} label="도움말" />
        <MenuRow label="로그아웃" muted arrow={false} onClick={() => setAsking(true)} />
      </Card>
      {asking && <LogoutDialog guardian={guardian} onClose={() => setAsking(false)} />}
    </Page>
  );
}

const Title = ({ children }) => <h2 className="pt-sm text-title2 font-bold text-ink first:pt-0">{children}</h2>;

function AlertToggles({ guardian }) {
  const state = useLoad(fetchAlertSettings);
  const { error, save } = useSave(state, saveAlertSettings);
  return (
    <LoadState state={state} notReady={<p className="text-body text-muted">서버가 준비되면 바꿀 수 있어요</p>}>
      {(settings) => (
        <div className="flex flex-col gap-lg">
          {error && <Notice>{error}</Notice>}
          <Toggle
            plain
            label="알림 끄기"
            desc="알림 모두 끄기 · 위급 알림은 울려요"
            checked={Boolean(settings.all_off)}
            onChange={(on) => save({ all_off: on })}
          />
          {!guardian && (
            <Toggle
              plain
              label="야간 알림 끄기"
              desc="밤 10시 ~ 아침 7시 · 위급 알림은 울려요"
              checked={Boolean(settings.night_off)}
              onChange={(on) => save({ night_off: on })}
            />
          )}
        </div>
      )}
    </LoadState>
  );
}

function LogoutDialog({ guardian, onClose }) {
  const { logout } = useAuth();
  const navigate = useNavigate();
  return (
    <ConfirmDialog
      title="로그아웃할까요?"
      desc={`로그아웃해도 기록과 ${guardian ? "사용자" : "보호자"} 알림\n모두 안전하게 유지돼요.`}
      confirm="로그아웃"
      cancelVariant={guardian ? "cancel" : "secondary"}
      variant={guardian ? "danger" : "primary"}
      onConfirm={async () => {
        await logout();
        navigate("/start", { replace: true });
      }}
      onClose={onClose}
    />
  );
}
