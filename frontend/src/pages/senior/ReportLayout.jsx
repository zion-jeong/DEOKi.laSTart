import { Check, ChevronDown } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import { fetchSensor } from "../../api/sensor.js";
import { useEscape } from "../../components/ui/BottomSheet.jsx";
import Button from "../../components/ui/Button.jsx";
import { REPORT_TYPES } from "../../components/ui/menus.js";
import { Page } from "../../components/ui/Screen.jsx";
import { GlucoseEmpty, SensorButton, SensorConnectCard, SensorOff, SensorWaiting } from "../../components/ui/SensorConnect.jsx";
import { InfoLine, Loading, LoadState } from "../../components/ui/States.jsx";
import { useSubject } from "../../hooks/useCare.js";
import { useLoad } from "../../hooks/useLoad.js";
import { useReportReadings } from "../../hooks/useReportReadings.js";
import { PersonButton } from "../caregiver/PersonSheet.jsx";
import DateBar from "./DateBar.jsx";
import { formatPeriod, PERIODS } from "./reportPeriod.js";

/*
 * 보고서 화면 틀. 사용자(/report/…)와 보호자(/g/report/…)가 같이 써요.
 * 상단바 제목을 누르면 보고서 종류가 펼쳐지고, 왼쪽은 사용자면 측정기 연결, 보호자면 볼 사람 바꾸기예요.
 */
export function ReportPage({ current, sub, children }) {
  const { guardian } = useSubject();
  return (
    <Page
      title={<ReportPicker current={current} base={guardian ? "/g/report" : "/report"} />}
      left={guardian ? <PersonButton /> : <SensorButton />}
      tab={guardian ? "guardian" : "senior"}
      sub={sub}
      className="pt-md!"
    >
      {children}
    </Page>
  );
}

/**
 * 기간 보고서 4개(목표 혈당 시간 · 저혈당 횟수 · 고혈당 횟수 · 평균 혈당)가 같이 쓰는 배치.
 * compute(readings) → 그래프에 쓸 값. 셀 수 있는 기록이 없으면 null (빈 화면)
 *   ※ 다시 그릴 때마다 계산하지 않도록 파일 맨 위에 만든 함수를 넘겨 주세요.
 * render(stats, { days, guardian }) → 그래프 부분
 */
export default function ReportLayout({ current, compute, render }) {
  const { guardian, linkId } = useSubject();
  const { days, range, state, setDays } = useReportReadings(linkId);
  const stats = useMemo(() => (state.data ? compute(state.data) : null), [state.data, compute]);
  const manual = useMemo(() => Boolean(state.data) && state.data.every((r) => r.reading_source === "manual"), [state.data]);

  return (
    <ReportPage current={current} sub={<DateBar>{formatPeriod(range)}</DateBar>}>
      <LoadState state={state}>
        {() =>
          stats === null ? (
            <NoReadings />
          ) : (
            <>
              {render(stats, { days, guardian })}
              {manual && <InfoLine>정확한 결과를 위해서 혈당측정기를 연동해 주세요</InfoLine>}
            </>
          )
        }
      </LoadState>
      <div role="group" aria-label="기간" className="mt-auto flex gap-sm pt-lg">
        {PERIODS.map((d) => (
          <button
            key={d}
            type="button"
            aria-pressed={d === days}
            onClick={() => setDays(d)}
            className={`min-h-[52px] flex-1 cursor-pointer rounded-full text-title2 ${
              d === days ? "bg-brand-soft font-bold text-brand-dark" : "bg-fill font-medium text-muted active:bg-line"
            }`}
          >
            {d}일
          </button>
        ))}
      </div>
    </ReportPage>
  );
}

/** 상단바 가운데 "목표 혈당 시간 ⌄" */
function ReportPicker({ current, base }) {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const close = () => setOpen(false);
  useEscape(open, close);
  const label = REPORT_TYPES.find((t) => t.key === current).label;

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
            className="fixed inset-0 top-[56px] z-10 cursor-default"
          />
          <ul
            role="listbox"
            aria-label="보고서 종류"
            className="absolute inset-x-lg top-[60px] z-20 rounded-2xl bg-page p-[6px] shadow-[0_4px_16px_#00000033]"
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
 */
export function NoReadings() {
  const { guardian, linkId, senior } = useSubject();
  const navigate = useNavigate();
  const sensor = useLoad(useCallback(() => fetchSensor(linkId), [linkId]));

  if (sensor.loading) return <Loading />;
  // 측정기 정보를 못 받았으면 연결됐는지 알 수 없으니 기록이 없다고만 해요
  if (sensor.error || sensor.data?.last_received_at) return <GlucoseEmpty title="혈당 기록이 없어요" />;
  if (sensor.data) return <SensorWaiting />;
  if (guardian) return <SensorOff name={senior.name} />;
  return (
    <section className="flex flex-1 flex-col justify-center gap-md">
      <SensorConnectCard />
      <Button onClick={() => navigate("/my/glucose/new")}>혈당 직접 입력</Button>
    </section>
  );
}
