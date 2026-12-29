import { useCallback } from "react";

import { fetchCareAlertSettings, saveCareAlertSettings } from "../../api/care.js";
import { fetchRobot } from "../../api/robot.js";
import { DeokiFace } from "../../components/ui/Art.jsx";
import { Toggle } from "../../components/ui/controls.jsx";
import { Row, Section } from "../../components/ui/list.jsx";
import Notice from "../../components/ui/Notice.jsx";
import { Page } from "../../components/ui/Screen.jsx";
import { LoadState } from "../../components/ui/States.jsx";
import { useSubject } from "../../hooks/useCare.js";
import { useLoad } from "../../hooks/useLoad.js";
import { useSave } from "../AlertSettingsPage.jsx";
import { RobotVolume } from "../DevicesPage.jsx";

const MINE = [
  ["glucose", "혈당 경고", "목표 범위를 벗어났을 때"],
  ["hospital", "내원 알림", "병원 가는 날 하루 전 · 당일"],
  ["missed", "식사 · 복약 알림", "먹을 시간이 지나도 기록이 없을 때"],
];
const SENIOR = [
  ["schedule", "식사 · 복약 알림", "덕이가 정해진 시간에 알려줘요"],
  ["measure", "혈당 측정 알림", "측정기 없이 직접 입력할 때만 켜세요"],
];

/* 돌봄 > 알림 설정 (Figma: 주보호자 · 일반 보호자). 돌보는 분 쪽 알림은 주보호자만 바꿔요 */
export default function CareAlertPage() {
  const { senior, linkId, canEdit } = useSubject();
  const state = useLoad(useCallback(() => fetchCareAlertSettings(linkId), [linkId]));
  const robot = useLoad(useCallback(() => fetchRobot(linkId), [linkId]));
  const { error, save } = useSave(state, (change) => saveCareAlertSettings(linkId, change));
  const only = canEdit ? "" : " · 주보호자만 변경";

  return (
    <Page title="알림 설정" back gap="gap-2xl">
      <Section title="항상 받는 알림">
        <Row label="넘어짐 · SOS" />
        <Row label="혈당 위험" />
      </Section>
      {error && <Notice>{error}</Notice>}
      <LoadState state={state}>
        {({ mine, senior: theirs }) => (
          <>
            <Section title="내 폰으로 받는 알림">
              {MINE.map(([key, label, desc]) => (
                <Toggle
                  key={key}
                  label={label}
                  desc={desc}
                  checked={mine[key]}
                  onChange={(on) => save({ mine: { ...mine, [key]: on } })}
                />
              ))}
            </Section>
            <Section title={`${senior.name}님 알림${only}`}>
              {SENIOR.map(([key, label, desc]) => (
                <Toggle
                  key={key}
                  label={label}
                  desc={desc}
                  disabled={!canEdit}
                  checked={theirs[key]}
                  onChange={(on) => save({ senior: { ...theirs, [key]: on } })}
                />
              ))}
            </Section>
          </>
        )}
      </LoadState>
      {robot.data && (
        <Section title={`덕이 로봇 소리${only}`} icon={<DeokiFace size={18} />}>
          <RobotVolume volume={robot.data.volume} linkId={linkId} disabled={!canEdit || !robot.data.connected} />
        </Section>
      )}
    </Page>
  );
}
