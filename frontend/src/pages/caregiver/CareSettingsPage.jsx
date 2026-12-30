import { useState } from "react";

import { fetchAlertSettings, saveAlertSettings } from "../../api/profile.js";
import { Segments, Slider, Toggle } from "../../components/ui/controls.jsx";
import { Card, MenuRow } from "../../components/ui/list.jsx";
import Notice from "../../components/ui/Notice.jsx";
import { Page } from "../../components/ui/Screen.jsx";
import { LoadState } from "../../components/ui/States.jsx";
import { useDisplay } from "../../hooks/useDisplay.js";
import { useLoad } from "../../hooks/useLoad.js";
import { useSave, VOLUMES } from "../AlertSettingsPage.jsx";
import { LogoutDialog } from "../SettingsPage.jsx";

// useDisplay의 FONT_SIZES 자리: 2 보통 · 3 크게
const FONTS = [
  { value: 2, label: "보통" },
  { value: 3, label: "크게" },
];

/* 보호자 설정 (Figma A′: 화면 · 소리 · 관리 카드 세 장) */
export default function CareSettingsPage() {
  const { font, dark, change } = useDisplay();
  const [asking, setAsking] = useState(false);

  return (
    <Page title="설정" tab="guardian" gap="gap-sm">
      <Title>화면</Title>
      <Card className="gap-md">
        <Toggle plain label="야간 모드" desc="어두운 화면으로 보기" checked={dark} onChange={(on) => change({ dark: on })} />
        <Line label="글자 크기">
          <Segments small label="글자 크기" options={FONTS} value={font >= 3 ? 3 : 2} onChange={(v) => change({ font: v })} />
        </Line>
      </Card>
      <Title>소리</Title>
      <Card>
        <Sound />
      </Card>
      <Title>관리</Title>
      <Card className="py-xs!">
        <MenuRow to="/g/settings/account" label="개인정보 관리" />
        <MenuRow to="/g/settings/roles" label="보호자 권한 설정" />
        <MenuRow to="/g/settings/help" label="도움말" />
        <MenuRow label="로그아웃" muted arrow={false} onClick={() => setAsking(true)} />
      </Card>
      {asking && <LogoutDialog guardian onClose={() => setAsking(false)} />}
    </Page>
  );
}

const Title = ({ children }) => <h2 className="pt-sm text-body font-bold text-ink first:pt-0">{children}</h2>;

function Line({ label, children }) {
  return (
    <div className="flex min-h-[48px] items-center justify-between gap-lg">
      <span className="shrink-0 text-body font-medium text-ink">{label}</span>
      {children}
    </div>
  );
}

function Sound() {
  const state = useLoad(fetchAlertSettings);
  const { error, save } = useSave(state, saveAlertSettings);
  return (
    <LoadState state={state} notReady={<p className="text-body text-muted">서버가 준비되면 바꿀 수 있어요</p>}>
      {(settings) => (
        <div className="flex flex-col gap-md">
          {error && <Notice>{error}</Notice>}
          <Toggle
            plain
            label="무음 모드"
            desc="알림 소리 끄기 · 위급 알림은 울려요"
            checked={settings.mute}
            onChange={(mute) => save({ mute })}
          />
          <Line label="소리 크기">
            <span className="w-full max-w-[210px]">
              <Slider
                plain
                label="소리 크기"
                steps={VOLUMES}
                value={settings.volume}
                disabled={settings.mute}
                onChange={(volume) => save({ volume })}
              />
            </span>
          </Line>
        </div>
      )}
    </LoadState>
  );
}
