import { useCallback, useEffect, useRef, useState } from "react";

import { fetchRobot, saveRobotVolume } from "../api/robot.js";
import { fetchSensor } from "../api/sensor.js";
import { formatDateTime, formatTime, spokenTime } from "../components/charts/format.js";
import { DeokiFace } from "../components/ui/Art.jsx";
import { VolumeSlider } from "../components/ui/controls.jsx";
import { Connected, Row, Section } from "../components/ui/list.jsx";
import Notice from "../components/ui/Notice.jsx";
import { Page } from "../components/ui/Screen.jsx";
import { InfoLine, Loading, LoadState, NotReady } from "../components/ui/States.jsx";
import { useSubject } from "../hooks/useCare.js";
import { useLoad } from "../hooks/useLoad.js";
import { dateKeyOf, todayKey } from "./senior/dailyReport.js";
import { formatDateKey, sensorUsage } from "./senior/sensorUsage.js";

/* 기기 연결 관리 (사용자) · 기기 관리 (보호자가 보는 돌보는 분의 기기) */
export default function DevicesPage() {
  const { guardian, linkId, canEdit } = useSubject();
  const robot = useLoad(useCallback(() => fetchRobot(linkId), [linkId]));
  const sensor = useLoad(useCallback(() => fetchSensor(linkId), [linkId]));
  const base = guardian ? `/g/care/${linkId}/devices` : "/settings/devices";

  const title = guardian ? "기기 관리" : "기기 연결 관리";

  if (robot.loading || sensor.loading) {
    return (
      <Page title={title} back>
        <Loading />
      </Page>
    );
  }
  return (
    <Page title={title} back gap="gap-3xl">
      <Section title="덕이 로봇" icon={<DeokiFace size={18} />}>
        <LoadState state={robot} notReady={<NotReady title="덕이 로봇 준비 중" desc="로봇이 서버와 연결되면 여기에서 볼 수 있어요" />}>
          {(data) => <Robot robot={data} linkId={linkId} guardian={guardian} canEdit={canEdit} />}
        </LoadState>
      </Section>
      <Section title="혈당측정기">
        <LoadState state={sensor}>{(data) => <Sensor sensor={data} base={base} guardian={guardian} dim={!canEdit} />}</LoadState>
      </Section>
    </Page>
  );
}

function Robot({ robot, linkId, guardian, canEdit }) {
  if (!robot) {
    return guardian ? (
      <Row label="덕이 로봇">등록 안 됨</Row>
    ) : (
      <Row to="/settings/devices/robot" label="덕이 로봇 등록하기" desc="로봇 뒤쪽 코드로 연결해요" />
    );
  }
  return (
    <>
      <Row label="연결 상태" to={!guardian && !robot.connected ? "/settings/devices/robot" : undefined}>
        <Connected on={robot.connected} />
      </Row>
      <Row label="배터리">{robot.connected ? `${robot.battery}%` : "확인 안 됨"}</Row>
      <RobotVolume volume={robot.volume} linkId={linkId} disabled={!canEdit || !robot.connected} />
    </>
  );
}

/** 로봇 소리 크기. 손을 멈추고 0.4초 뒤에 한 번만 저장해요 */
export function RobotVolume({ volume, linkId, disabled }) {
  const [value, setValue] = useState(volume);
  const [error, setError] = useState("");
  const saved = useRef(volume);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);

  const change = (next) => {
    setValue(next);
    setError("");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      saveRobotVolume(next, linkId).then(
        () => (saved.current = next),
        (failure) => {
          setValue(saved.current);
          setError(failure.message);
        },
      );
    }, 400);
  };

  return (
    <section className="flex flex-col gap-md border-b border-line px-xs py-xl">
      <div className="flex flex-wrap items-center justify-between gap-sm">
        <h3 className="text-body font-medium text-ink">로봇 소리 크기</h3>
        <InfoLine>응급 상황에는 적용되지 않아요</InfoLine>
      </div>
      <VolumeSlider label="로봇 소리 크기" value={value} onChange={change} disabled={disabled} />
      {error && <Notice>{error}</Notice>}
    </section>
  );
}

/** 오늘이면 시각만, 아니면 날짜도 */
function receivedText(at, guardian) {
  const today = dateKeyOf(at) === todayKey();
  if (guardian) return today ? formatTime(at) : formatDateTime(at);
  return today ? spokenTime(at) : `${formatDateKey(dateKeyOf(at))} ${spokenTime(at)}`;
}

function Sensor({ sensor, base, guardian, dim }) {
  if (!sensor) {
    return guardian ? (
      <Row label="혈당측정기">연결 안 됨</Row>
    ) : (
      <Row to={`${base}/connect`} label="혈당측정기 연결하기" desc="연결하면 혈당이 자동으로 들어와요" />
    );
  }
  const { day, wearDays } = sensorUsage(sensor);
  return (
    <>
      <Row label="혈당측정기" dim={dim} to={guardian ? undefined : `${base}/connect`}>
        {sensor.sensor_name}
      </Row>
      <Row label="혈당측정기 연결">
        <Connected on={sensor.connected} />
      </Row>
      <Row label="마지막 수신">{sensor.last_received_at ? receivedText(sensor.last_received_at, guardian) : "아직 없음"}</Row>
      <Row
        to={`${base}/usage`}
        dim={dim}
        label={wearDays - day > 0 ? `센서 교체까지 ${wearDays - day}일` : "센서를 바꿀 때예요"}
        desc={`${formatDateKey(sensor.connected_on)}에 붙임 · 사용량 자세히 보기`}
      />
    </>
  );
}
