import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Pencil } from "lucide-react";

import AttachDatePicker from "../../components/ui/AttachDatePicker.jsx";
import Button from "../../components/ui/Button.jsx";
import Notice from "../../components/ui/Notice.jsx";
import { useSensor } from "../../hooks/useSensor.js";
import { CONNECT_PATH, NoReadings, ReportPicker } from "./ReportLayout.jsx";
import { attachableRange, clampKey, formatDateKey, keysBetween, sensorUsage } from "./sensorUsage.js";

/*
 * 보고서 · 혈당측정기 사용량 (Figma: 측정기 사용량 / 0% / 붙인 날 고르기 / 측정기 없음)
 * 다른 보고서와 달리 날짜 범위 줄 · 기간 버튼이 없어요.
 * 측정기 정보는 화면 메모리에만 둬요 (브라우저에 저장하지 않음).
 */
export default function ReportSensorPage({ onSignedOut }) {
  const navigate = useNavigate();
  const { loading, sensor, error, retry, saveAttachedOn } = useSensor(onSignedOut);

  return (
    <main className="flex flex-col gap-xl px-lg pb-2xl">
      <ReportPicker current="/report/sensor" onPick={(to) => navigate(to)} />

      {loading ? (
        <p className="py-3xl text-center text-body text-muted">혈당측정기 정보를 불러오는 중이에요</p>
      ) : error ? (
        <div className="flex flex-col gap-md">
          <Notice>{error}</Notice>
          <Button variant="secondary" size="md" onClick={retry}>
            다시 시도
          </Button>
        </div>
      ) : sensor ? (
        <SensorUsage sensor={sensor} onSave={saveAttachedOn} />
      ) : (
        <NoReadings onConnect={() => navigate(CONNECT_PATH)} />
      )}
    </main>
  );
}

function SensorUsage({ sensor, onSave }) {
  const [picking, setPicking] = useState(false);
  const { day, wearDays, percent, replaceOn } = sensorUsage(sensor);
  const range = attachableRange(sensor.wear_days);

  return (
    <section aria-label="혈당측정기 사용량" className="flex flex-col gap-lg">
      <div className="flex flex-col gap-xs">
        <p className="text-caption text-muted">지금 쓰는 혈당측정기</p>
        <p className="text-title2 font-bold text-ink">{sensor.name}</p>
      </div>

      <div className="flex flex-col gap-md">
        <p className="flex items-baseline gap-sm">
          {/* 붙인 날이 오늘(0%)이면 흐린 색 (Figma 그림 2) */}
          <span
            className={`text-[56px] leading-[64px] font-bold ${percent === 0 ? "text-line-strong" : "text-brand"}`}
          >
            {percent}%
          </span>
          <span className="text-body text-muted">사용했어요</span>
        </p>
        <div
          role="progressbar"
          aria-label="혈당측정기 사용량"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          className="h-[12px] overflow-hidden rounded-full bg-fill"
        >
          <div className="h-full rounded-full bg-brand" style={{ width: `${percent}%` }} />
        </div>
      </div>

      <dl className="flex flex-col gap-lg">
        <Row label="사용 기간">
          {wearDays}일 중 {day}일째
        </Row>
        <Row label="붙인 날">
          <span className="flex items-center gap-xs">
            {formatDateKey(sensor.attached_on)}
            <button
              type="button"
              aria-label="붙인 날 바꾸기"
              onClick={() => setPicking(true)}
              className="-m-xs cursor-pointer rounded-lg p-xs text-muted active:bg-fill"
            >
              <Pencil size={18} aria-hidden />
            </button>
          </span>
        </Row>
        <Row label="바꿀 날">{formatDateKey(replaceOn)}</Row>
        <Row label="연결 상태">
          {sensor.connected ? (
            <span className="flex items-center gap-xs text-ok-text">
              <span className="size-[10px] rounded-full bg-ok" aria-hidden />
              연결됨
            </span>
          ) : (
            <span className="flex items-center gap-xs text-ink-disabled">
              <span className="size-[10px] rounded-full bg-ink-disabled" aria-hidden />
              연결 안 됨
            </span>
          )}
        </Row>
      </dl>

      {/* 열 때마다 지금 붙인 날에서 시작하도록, 열려 있을 때만 그려요 */}
      {picking && (
        <AttachDatePicker
          keys={keysBetween(range)}
          initial={clampKey(sensor.attached_on, range)}
          onClose={() => setPicking(false)}
          onDone={async (key) => {
            await onSave(key);
            setPicking(false);
          }}
        />
      )}
    </section>
  );
}

/** 왼쪽 이름 · 오른쪽 값 한 줄 */
function Row({ label, children }) {
  return (
    <div className="flex items-center justify-between">
      <dt className="text-body text-muted">{label}</dt>
      <dd className="text-body font-bold text-ink">{children}</dd>
    </div>
  );
}
