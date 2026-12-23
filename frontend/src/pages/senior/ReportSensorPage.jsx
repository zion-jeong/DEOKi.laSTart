// [백엔드 임시 화면] 12-22 백엔드가 생성한 임시 화면이에요. 기능 확인용이라 디자인은 프론트엔드에서 확인 · 수정해 주세요. (붙인 날 고르기 → 연동된 날 표시, 혈당측정기 관리 버튼)
import { useNavigate } from "react-router-dom";

import Button from "../../components/ui/Button.jsx";
import Notice from "../../components/ui/Notice.jsx";
import { useSensor } from "../../hooks/useSensor.js";
import { CONNECT_PATH, NoReadings, ReportPicker } from "./ReportLayout.jsx";
import { formatDateKey, sensorUsage } from "./sensorUsage.js";

/*
 * 보고서 · 혈당측정기 사용량 (Figma: 측정기 사용량 / 0% / 측정기 없음)
 * 다른 보고서와 달리 날짜 범위 줄 · 기간 버튼이 없어요.
 * 사용량은 연동된 날부터 세요. 사용 기간 바꾸기 · 새 측정기 등록은 혈당측정기 연동 화면에서 해요.
 * 측정기 정보는 화면 메모리에만 둬요 (브라우저에 저장하지 않음).
 */
export default function ReportSensorPage({ onSignedOut }) {
  const navigate = useNavigate();
  const { loading, sensor, error, retry } = useSensor(onSignedOut);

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
        <SensorUsage sensor={sensor} onManage={() => navigate(CONNECT_PATH)} />
      ) : (
        <NoReadings onConnect={() => navigate(CONNECT_PATH)} />
      )}
    </main>
  );
}

function SensorUsage({ sensor, onManage }) {
  const { day, wearDays, percent, replaceOn } = sensorUsage(sensor);

  return (
    <section aria-label="혈당측정기 사용량" className="flex flex-col gap-lg">
      <div className="flex flex-col gap-xs">
        <p className="text-caption text-muted">지금 쓰는 혈당측정기</p>
        <p className="text-title2 font-bold text-ink">{sensor.sensor_name}</p>
      </div>

      <div className="flex flex-col gap-md">
        <p className="flex items-baseline gap-sm">
          {/* 연동된 날이 오늘(0%)이면 흐린 색 (Figma 그림 2) */}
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
        <Row label="연동된 날">{formatDateKey(sensor.connected_on)}</Row>
        <Row label="바꿀 날">{formatDateKey(replaceOn)}</Row>
        <Row label="연결 상태">
          <ConnectedState connected={sensor.connected} />
        </Row>
      </dl>

      <Button variant="secondary" size="md" onClick={onManage}>
        혈당측정기 관리
      </Button>
    </section>
  );
}

/** 연결됨(초록 점) · 연결 안 됨(회색 점) */
export function ConnectedState({ connected }) {
  return connected ? (
    <span className="flex items-center gap-xs text-ok-text">
      <span className="size-[10px] rounded-full bg-ok" aria-hidden />
      연결됨
    </span>
  ) : (
    <span className="flex items-center gap-xs text-ink-disabled">
      <span className="size-[10px] rounded-full bg-ink-disabled" aria-hidden />
      연결 안 됨
    </span>
  );
}

/** 왼쪽 이름 · 오른쪽 값 한 줄 */
export function Row({ label, children }) {
  return (
    <div className="flex items-center justify-between gap-md">
      <dt className="shrink-0 text-body text-muted">{label}</dt>
      <dd className="min-w-0 text-right text-body font-bold break-all text-ink">{children}</dd>
    </div>
  );
}
