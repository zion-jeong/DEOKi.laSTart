import { ChevronDown, ChevronUp, Pencil, TriangleAlert } from "lucide-react";
import { useCallback, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";

import { fetchReadingsBetween } from "../../api/glucose.js";
import DayChart from "../../components/charts/DayChart.jsx";
import Button from "../../components/ui/Button.jsx";
import { Chip } from "../../components/ui/controls.jsx";
import { Page } from "../../components/ui/Screen.jsx";
import { InfoLine, LoadState } from "../../components/ui/States.jsx";
import { useLoad } from "../../hooks/useLoad.js";
import { clockText, dailyPoints, dayRange, safeDateKey, shiftDay, todayKey } from "./dailyReport.js";
import DateBar from "./DateBar.jsx";
import { isBeyond } from "./timeSlots.js";
import { formatDateKey } from "./sensorUsage.js";
import ValueCard from "./ValueCard.jsx";

/* 혈당 기록 (Figma: 647:1023~ 혈당 직접입력 · 혈당 기록). 하루씩 넘겨 봐요 */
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
        </DateBar>
      }
      actions={<Button onClick={() => navigate("/my/glucose/new")}>직접 입력</Button>}
    >
      {from?.saved && (
        <p role="status" className="rounded-xl bg-ok-subtle px-lg py-md text-body font-medium text-ok-text">
          {from.saved}
        </p>
      )}
      <LoadState state={state}>
        {() =>
          readings.length === 0 ? (
            <InfoLine box>{isToday ? "아직 오늘 기록이 없어요. 혈당을 직접 입력해 주세요" : "이날은 기록이 없어요"}</InfoLine>
          ) : (
            <DayLog readings={readings} date={date} isToday={isToday} />
          )
        }
      </LoadState>
    </Page>
  );
}

function DayLog({ readings, date, isToday }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(true);
  const [only, setOnly] = useState(null); // "low" | "high"
  const points = dailyPoints(readings);
  const values = points.map((p) => p.value);
  const last = points[points.length - 1];
  const manual = readings.every((r) => r.reading_source === "manual");
  // 측정기 기록은 5분마다라 목록에는 직접 입력한 것과 목표를 벗어난 것만 보여줘요
  const rows = readings.filter((r) =>
    only ? isBeyond(r, only) : manual || r.reading_source === "manual" || isBeyond(r, "low") || isBeyond(r, "high"),
  );

  return (
    <>
      <ValueCard
        title="마지막 기록"
        value={last.value}
        sub={`${isToday ? "오늘 " : ""}최고 ${Math.max(...values)} · 최저 ${Math.min(...values)}`}
      />
      <DayChart
        key={date}
        points={points}
        mode={manual ? "dots" : "line"}
        label={`${formatDateKey(date)} 혈당 그래프(mg/dL). 기록 ${points.length}건.`}
      />
      <section className="border-t border-line pt-lg">
        <div className="flex items-center gap-sm pb-sm">
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
            className="flex flex-1 cursor-pointer items-center gap-xs text-body font-bold text-ink"
          >
            기록 {open ? <ChevronUp size={20} aria-hidden /> : <ChevronDown size={20} aria-hidden />}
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
            <ul>
              {rows.map((r) => {
                const out = isBeyond(r, "low") || isBeyond(r, "high");
                const editable = r.reading_source === "manual" && r.reading_id !== undefined;
                return (
                  <li key={`${r.measured_at}-${r.reading_source}`} className="flex min-h-[50px] items-center gap-md">
                    <span className="w-[42px] shrink-0 text-caption text-muted">{clockText(r.measured_at)}</span>
                    <span className={`flex flex-1 items-center gap-xs text-body font-bold ${out ? "text-warn-text" : "text-ink"}`}>
                      {out && <TriangleAlert size={18} aria-label="목표 범위 밖" />}
                      {r.value_mg_dl} mg/dL
                    </span>
                    {editable ? (
                      <button
                        type="button"
                        onClick={() => navigate(`/my/glucose/${r.reading_id}`, { state: { reading: r } })}
                        className="flex cursor-pointer items-center gap-xs rounded-full bg-fill px-md py-xs text-caption font-medium text-muted active:bg-line"
                      >
                        직접 입력 <Pencil size={14} aria-label="수정" />
                      </button>
                    ) : (
                      r.reading_source === "manual" && (
                        <span className="rounded-full bg-fill px-md py-xs text-caption font-medium text-muted">직접 입력</span>
                      )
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
