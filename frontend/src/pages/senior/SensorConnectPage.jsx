// [백엔드 임시 화면] 12-22 백엔드가 생성한 임시 화면이에요. 기능 확인용이라 디자인은 프론트엔드에서 확인 · 수정해 주세요. (새 화면: 혈당측정기 연결)
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Droplet } from "lucide-react";

import { SENSOR_CONNECT_URL } from "../../api/sensor.js";
import { formatDateTime } from "../../components/charts/format.js";
import Button from "../../components/ui/Button.jsx";
import Notice from "../../components/ui/Notice.jsx";
import TextField from "../../components/ui/TextField.jsx";
import { useSensor } from "../../hooks/useSensor.js";
import { ConnectedState, Row } from "./ReportSensorPage.jsx";
import { formatDateKey } from "./sensorUsage.js";

// 케어센스 에어 최대 사용 기간 (서버 CgmSensor.MAX_WEAR_DAYS와 같아요)
const MAX_WEAR_DAYS = 15;

/*
 * 설정 · 혈당측정기 연동 (Figma 준비 중이라 기능만 먼저 만든 화면)
 * 연결하면 서버가 측정기 데이터에서 일련번호를 받고, 연동된 날은 오늘로 저장해요.
 * 연동이 안 돼 있으면 측정기 연동 화면(시연: 덱스콤 샌드박스 로그인)으로 갔다가 이 화면으로 돌아와요.
 */
export default function SensorConnectPage({ onSignedOut }) {
  const [params] = useSearchParams();
  const { loading, sensor, error, retry, register, saveWearDays } = useSensor(onSignedOut);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");

  async function connect() {
    setBusy(true);
    setActionError("");
    try {
      await register();
    } catch (e) {
      // 연동이 없거나 끊겼으면 연동부터 해요 (서버가 끝나면 이 화면으로 돌려보내요)
      if (e.status === 409) {
        window.location.assign(SENSOR_CONNECT_URL);
        return;
      }
      setActionError(e.message);
    }
    setBusy(false);
  }

  if (loading) return <p className="py-3xl text-center text-body text-muted">혈당측정기 정보를 불러오는 중이에요</p>;

  return (
    <main className="flex flex-col gap-xl px-lg pt-lg pb-2xl">
      {error ? (
        <div className="flex flex-col gap-md">
          <Notice>{error}</Notice>
          <Button variant="secondary" size="md" onClick={retry}>
            다시 시도
          </Button>
        </div>
      ) : sensor ? (
        <SensorInfo
          sensor={sensor}
          justConnected={params.get("connected") === "1"}
          busy={busy}
          onReplace={connect}
          onSaveWearDays={saveWearDays}
        />
      ) : (
        <section className="flex flex-col items-center gap-md pt-lg text-center">
          <span className="flex size-[64px] items-center justify-center rounded-full bg-fill text-ink">
            <Droplet size={28} aria-hidden />
          </span>
          <p className="text-title2 font-bold text-ink">혈당측정기를 연결해 주세요</p>
          <p className="text-body text-muted">연결하면 일련번호와 연동된 날이 자동으로 저장돼요</p>
          <Button className="max-w-[260px]" disabled={busy} onClick={connect}>
            {busy ? "연결하는 중" : "혈당측정기 연결"}
          </Button>
        </section>
      )}
      {actionError && <Notice>{actionError}</Notice>}
    </main>
  );
}

function SensorInfo({ sensor, justConnected, busy, onReplace, onSaveWearDays }) {
  const [confirming, setConfirming] = useState(false);

  return (
    <section aria-label="연동된 혈당측정기" className="flex flex-col gap-xl">
      {justConnected && <p className="text-body font-medium text-ok-text">혈당측정기를 연동했어요</p>}

      <dl className="flex flex-col gap-lg">
        <Row label="측정기 이름">{sensor.sensor_name}</Row>
        <Row label="일련번호">{sensor.serial_no}</Row>
        <Row label="연동된 날">{formatDateKey(sensor.connected_on)}</Row>
        <Row label="마지막 수신">
          {sensor.last_received_at ? formatDateTime(sensor.last_received_at) : "아직 없음"}
        </Row>
        <Row label="연결 상태">
          <ConnectedState connected={sensor.connected} />
        </Row>
      </dl>

      {/* 서버에서 받은 값이 바뀌면 입력칸도 새로 시작해요 */}
      <WearDaysField key={sensor.wear_days} saved={sensor.wear_days} onSave={onSaveWearDays} />

      {confirming ? (
        <div className="flex flex-col gap-md rounded-xl border border-line p-lg">
          <p className="text-body text-ink">
            새 측정기로 바꾸면 연동된 날은 오늘로, 사용 기간은 {MAX_WEAR_DAYS}일로 다시 시작해요.
          </p>
          <div className="flex gap-md">
            <Button variant="secondary" size="md" onClick={() => setConfirming(false)}>
              취소
            </Button>
            <Button
              size="md"
              disabled={busy}
              onClick={async () => {
                await onReplace();
                setConfirming(false);
              }}
            >
              {busy ? "바꾸는 중" : "바꾸기"}
            </Button>
          </div>
        </div>
      ) : (
        <Button variant="secondary" size="md" onClick={() => setConfirming(true)}>
          새 측정기로 바꾸기
        </Button>
      )}
    </section>
  );
}

/** 사용 기간(일). 측정기를 일찍 뗄 때 줄일 수 있어요 (1 ~ 15일) */
function WearDaysField({ saved, onSave }) {
  const [value, setValue] = useState(String(saved));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const days = Number(value);
  const valid = /^\d+$/.test(value) && days >= 1 && days <= MAX_WEAR_DAYS;

  async function save() {
    setSaving(true);
    setError("");
    try {
      await onSave(days);
    } catch (e) {
      setError(e.message);
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-md">
      <TextField
        label="사용 기간(일)"
        type="text"
        inputMode="numeric"
        value={value}
        onChange={(e) => setValue(e.target.value.trim())}
        hint={
          error
            ? { tone: "error", text: error }
            : valid
              ? null
              : { tone: "error", text: `1~${MAX_WEAR_DAYS}일로 정해 주세요` }
        }
      />
      <Button size="md" disabled={!valid || days === saved || saving} onClick={save}>
        사용 기간 저장
      </Button>
    </div>
  );
}
