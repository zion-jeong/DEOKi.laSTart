import { ChevronDown, ChevronUp, TriangleAlert } from "lucide-react";
import { useCallback, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";

import { fetchReadingsBetween } from "../../api/glucose.js";
import { spokenClock } from "../../components/charts/format.js";
import Button from "../../components/ui/Button.jsx";
import { Chip } from "../../components/ui/controls.jsx";
import LastValueCard from "../../components/ui/LastValueCard.jsx";
import { Page } from "../../components/ui/Screen.jsx";
import { InfoLine, LoadState } from "../../components/ui/States.jsx";
import Toast from "../../components/ui/Toast.jsx";
import { useLoad } from "../../hooks/useLoad.js";
import { clockText, dayRange, safeDateKey, shiftDay, todayKey } from "./dailyReport.js";
import DateBar from "./DateBar.jsx";
import { formatDateKey } from "./sensorUsage.js";
import { isBeyond } from "./timeSlots.js";
import { EditChip } from "./TodaySchedulePage.jsx";

/* 혈당 기록 (Figma 01 A′). 하루씩 넘겨 봐요. 마지막 기록 카드 → 기록 목록(저혈당 · 고혈당만 골라 볼 수 있어요) */
export default function GlucoseLogPage() {
  const navigate = useNavigate();
  const { state: from } = useLocation();
  const [params, setParams] = useSearchParams();
  const date = safeDateKey(params.get("date"));
  const isToday = date === todayKey();
  const load = useCallback(() => {
    const { start, end } = dayRange(date);
    return fetchReadingsBetween(start, end);
  }, [date]);
  const state = useLoad(load);

  const goTo = (key) => setParams(key === todayKey() ? {} : { date: key }, { replace: true });
  const readings = (state.data ?? []).filter((r) => r.value_mg_dl !== null);

  return (
    <Page
      title="혈당 기록"
      back
      onBack={() => navigate("/my")}
      sub={
        <DateBar onPrev={() => goTo(shiftDay(date, -1))} onNext={isToday ? null : () => goTo(shiftDay(date, 1))}>
          {formatDateKey(date)}
          {isToday && " · 오늘"}
        </DateBar>
      }
      className="pt-md!"
      actions={<Button onClick={() => navigate("/my/glucose/new")}>직접 입력</Button>}
    >
      <LoadState state={state}>
        {() =>
          readings.length === 0 ? (
            <InfoLine box>{isToday ? "아직 오늘 기록이 없어요. 혈당을 직접 입력해 주세요" : "이날은 기록이 없어요"}</InfoLine>
          ) : (
            <DayLog readings={readings} />
          )
        }
      </LoadState>
      {from?.saved && <Toast>{from.saved}</Toast>}
    </Page>
  );
}

function DayLog({ readings }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(true);
  const [only, setOnly] = useState(null); // "low" | "high"
  const manual = readings.every((r) => r.reading_source === "manual");
  // 측정기 기록은 5분마다라 목록에는 직접 입력한 것과 목표를 벗어난 것만 보여줘요
  const rows = readings.filter((r) =>
    only ? isBeyond(r, only) : manual || r.reading_source === "manual" || isBeyond(r, "low") || isBeyond(r, "high"),
  );

  return (
    <>
      <LastValueCard title="마지막 기록" reading={readings[0]} />
      <section>
        <div className="flex flex-wrap items-center gap-sm pb-md">
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
            className="flex min-h-[48px] flex-1 cursor-pointer items-center gap-xs text-title2 font-bold text-ink"
          >
            기록 {open ? <ChevronUp size={22} aria-hidden /> : <ChevronDown size={22} aria-hidden />}
          </button>
          <Chip on={only === "low"} onClick={() => setOnly(only === "low" ? null : "low")}>
            저혈당
          </Chip>
          <Chip on={only === "high"} onClick={() => setOnly(only === "high" ? null : "high")}>
            고혈당
          </Chip>
        </div>
        {open &&
          (rows.length === 0 ? (
            <p className="py-xl text-center text-title2 text-muted">
              {only ? `${only === "low" ? "저혈당" : "고혈당"} 기록 없음` : "직접 입력한 기록 없음"}
            </p>
          ) : (
            <ul className="flex flex-col gap-sm">
              {rows.map((r) => {
                const out = isBeyond(r, "low") || isBeyond(r, "high");
                const byHand = r.reading_source === "manual";
                return (
                  <li
                    key={`${r.measured_at}-${r.reading_source}`}
                    className={`flex min-h-[84px] items-center gap-md rounded-xl border px-lg py-md ${out ? "border-missed bg-warn-subtle" : "border-card-line bg-page"}`}
                  >
                    <span className="flex min-w-0 flex-1 flex-col gap-[2px]">
                      <span className="text-title2 text-muted">{spokenClock(clockText(r.measured_at))}</span>
                      <span className={`flex items-center gap-sm text-title1 font-bold ${out ? "text-warn-text" : "text-ink"}`}>
                        {out && <TriangleAlert size={24} className="shrink-0" aria-label="목표 범위 밖" />}
                        {r.value_mg_dl} mg/dL
                      </span>
                    </span>
                    {byHand && r.reading_id !== undefined && (
                      <EditChip label={`${r.value_mg_dl} 수정하기`} onClick={() => navigate(`/my/glucose/${r.reading_id}`, { state: { reading: r } })} />
                    )}
                  </li>
                );
              })}
            </ul>
          ))}
      </section>
    </>
  );
}
