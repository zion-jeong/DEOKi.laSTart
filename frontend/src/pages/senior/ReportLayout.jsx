import { Check, ChevronDown } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { useEscape } from "../../components/ui/BottomSheet.jsx";
import Button from "../../components/ui/Button.jsx";
import { REPORT_TYPES } from "../../components/ui/menus.js";
import { GlucoseEmpty, SensorConnectCard, SensorOffBox, SensorWaiting } from "../../components/ui/SensorConnect.jsx";
import { InfoLine, Loading } from "../../components/ui/States.jsx";
import { useSubject } from "../../hooks/useCare.js";
import { useSensor } from "../../hooks/useSensor.js";

/* 보고서 화면이 같이 쓰는 조각: 종류 고르기 · 기록이 없을 때. 화면은 pages/ReportPages.jsx */

/** 상단바 가운데 "평균 혈당 ⌄". 누르면 상단바 아래로 종류가 펼쳐져요 */
export function ReportPicker({ current }) {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const close = () => setOpen(false);
  useEscape(open, close);
  const { guardian } = useSubject();
  const base = guardian ? "/g/report" : "/report";
  const { label } = REPORT_TYPES.find((t) => t.key === current);

  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => setOpen(!open)}
        className="flex cursor-pointer items-center gap-sm text-title2 font-bold text-ink"
      >
        {label}
        <ChevronDown size={20} aria-hidden className={`transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <>
          <button
            type="button"
            aria-label="보고서 종류 닫기"
            tabIndex={-1}
            onClick={close}
            className="fixed inset-0 top-[56px] z-10 mx-auto max-w-[448px] cursor-default bg-dim"
          />
          <ul
            role="listbox"
            aria-label="보고서 종류"
            className="absolute inset-x-0 top-[56px] z-20 bg-page p-[6px] shadow-[0_4px_16px_#00000033]"
          >
            {REPORT_TYPES.map((t) => {
              const on = t.key === current;
              return (
                <li key={t.key} role="option" aria-selected={on}>
                  <button
                    type="button"
                    onClick={() => {
                      close();
                      if (!on) navigate(`${base}/${t.key}`, { replace: true });
                    }}
                    className={`relative min-h-[52px] w-full cursor-pointer rounded-xl text-center text-body ${
                      on ? "bg-brand-soft font-bold text-brand-dark" : "font-medium text-ink active:bg-fill"
                    }`}
                  >
                    {t.label}
                    {on && <Check size={20} aria-hidden className="absolute top-1/2 right-lg -translate-y-1/2" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </>
  );
}

/**
 * 보여줄 기록이 없을 때. 측정기 상태에 따라 달라요.
 * 연결 안 됨: 사용자는 연결하기 · 직접 입력, 보호자는 안내만 / 연결 직후: 대기 중 / 그 밖: 기록 없음
 * note: 연결하기 아래에 붙일 안내 (사용자)
 */
export function NoReadings({ note }) {
  const { guardian, linkId } = useSubject();
  const navigate = useNavigate();
  const sensor = useSensor();

  if (sensor.loading) return <Loading />;
  // 측정기 정보를 못 받았으면 연결됐는지 알 수 없으니 기록이 없다고만 해요
  if (sensor.error || sensor.data?.last_received_at) return <GlucoseEmpty title="혈당 기록이 없어요" />;
  if (sensor.data) return <SensorWaiting />;
  if (guardian) return <SensorOffBox linkId={linkId} />;
  return (
    <section className="flex flex-1 flex-col justify-center gap-md">
      <SensorConnectCard />
      <Button onClick={() => navigate("/my/glucose/new")}>혈당 직접 입력</Button>
      {note && <InfoLine>{note}</InfoLine>}
    </section>
  );
}
