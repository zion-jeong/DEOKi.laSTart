import { Pencil } from "lucide-react";
import { useCallback, useState } from "react";

import { fetchSensor, updateSensorStart } from "../api/sensor.js";
import { Connected, Fact } from "../components/ui/list.jsx";
import { Page } from "../components/ui/Screen.jsx";
import { InfoLine, LoadState } from "../components/ui/States.jsx";
import { DateSheet } from "../components/ui/WheelSheet.jsx";
import { useSubject } from "../hooks/useCare.js";
import { useLoad } from "../hooks/useLoad.js";
import { attachableRange, clampKey, formatDateKey, keysBetween, sensorUsage } from "./senior/sensorUsage.js";

/* 혈당측정기 사용량 (Figma: 67% · 0% · 붙인 날 고르기). 일반 보호자는 보기만 해요 */
export default function SensorUsagePage() {
  const { linkId, canEdit } = useSubject();
  const state = useLoad(useCallback(() => fetchSensor(linkId), [linkId]));
  return (
    <Page title="혈당측정기 사용량" back bell>
      <LoadState state={state}>
        {(sensor) =>
          sensor ? (
            <Usage sensor={sensor} canEdit={canEdit} onSave={async (key) => state.setData(await updateSensorStart(key, linkId))} />
          ) : (
            <InfoLine box>연결된 혈당측정기가 없어요</InfoLine>
          )
        }
      </LoadState>
    </Page>
  );
}

function Usage({ sensor, canEdit, onSave }) {
  const [picking, setPicking] = useState(false);
  const { day, wearDays, percent, replaceOn } = sensorUsage(sensor);
  const range = attachableRange(wearDays);

  return (
    <section aria-label="혈당측정기 사용량" className="flex flex-col gap-lg pt-md">
      <div className="flex flex-col gap-xs">
        <p className="text-caption text-muted">지금 쓰는 혈당측정기</p>
        <p className="text-title2 font-bold text-ink">{sensor.sensor_name}</p>
      </div>
      <p className="flex items-baseline gap-sm">
        <span className={`text-[3.25rem] leading-[3.75rem] font-bold ${percent === 0 ? "text-ink-disabled" : "text-brand-dark"}`}>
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
      <dl className="flex flex-col gap-lg">
        <Fact label="사용 기간">
          <b>
            {wearDays}일 중 {day}일째
          </b>
        </Fact>
        <Fact label="붙인 날">
          {canEdit ? (
            <button type="button" onClick={() => setPicking(true)} className="flex cursor-pointer items-center gap-sm font-bold">
              {formatDateKey(sensor.connected_on)}
              <Pencil size={18} className="text-muted" aria-label="바꾸기" />
            </button>
          ) : (
            <b>{formatDateKey(sensor.connected_on)}</b>
          )}
        </Fact>
        <Fact label="바꿀 날">
          <b>{formatDateKey(replaceOn)}</b>
        </Fact>
        <Fact label="연결 상태">
          <Connected on={sensor.connected} />
        </Fact>
      </dl>
      {picking && (
        <DateSheet
          title="붙인 날"
          keys={keysBetween(range)}
          initial={clampKey(sensor.connected_on, range)}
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
