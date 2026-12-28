import { useState } from "react";

import { fetchAlertSettings, saveAlertSettings } from "../api/profile.js";
import { Toggle, VolumeSlider } from "../components/ui/controls.jsx";
import Notice from "../components/ui/Notice.jsx";
import { Page } from "../components/ui/Screen.jsx";
import { LoadState } from "../components/ui/States.jsx";
import { useLoad } from "../hooks/useLoad.js";
import { Setting } from "./DisplayPage.jsx";

const VOLUMES = ["작게", "보통", "크게"];

/* 알림 설정(사용자) · 소리 설정(보호자). 같은 화면이고 제목만 달라요 */
export default function AlertSettingsPage({ guardian = false }) {
  const state = useLoad(fetchAlertSettings);
  const { error, save } = useSave(state, saveAlertSettings);

  return (
    <Page title={guardian ? "소리 설정" : "알림 설정"} back bell={!guardian} gap="gap-0">
      {error && <Notice>{error}</Notice>}
      <LoadState state={state}>
        {(settings) => (
          <>
            <Toggle
              label="무음 모드"
              desc="켜도 응급 알림은 울려요"
              checked={settings.mute}
              onChange={(mute) => save({ mute })}
            />
            {!settings.mute && (
              <Setting title="소리 크기">
                <VolumeSlider label="소리 크기" steps={VOLUMES} value={settings.volume} onChange={(volume) => save({ volume })} />
              </Setting>
            )}
            <Toggle
              label="야간 알림 끄기"
              desc="밤 10시 ~ 아침 7시 · 위급 알림은 울려요"
              checked={settings.night_off}
              onChange={(nightOff) => save({ night_off: nightOff })}
            />
          </>
        )}
      </LoadState>
    </Page>
  );
}

/** 스위치를 바로 바꿔 보여주고 저장해요. 저장이 안 되면 되돌리고 알려줘요 */
export function useSave(state, send) {
  const [error, setError] = useState("");
  const save = async (change) => {
    const before = state.data;
    setError("");
    state.setData({ ...before, ...change });
    try {
      await send(change);
    } catch (failure) {
      state.setData(before);
      setError(failure.message);
    }
  };
  return { error, save };
}
