import { SLOT_TICKS } from "../../pages/senior/timeSlots.js";
import { AXIS, BANDS, TARGET } from "./bands.js";

/*
 * 하루 3시간 × 8칸 세로 막대그래프 (라이브러리 없이 div로 그려요)
 * Figma: 보고서 저혈당 횟수 · 고혈당 횟수 · 평균 혈당
 *
 * values    칸마다 값 8개. null이면 막대를 그리지 않아요
 * max       막대 맨 위가 뜻하는 값
 * barClass  막대 색 (예: "bg-data")
 * showValues 막대 위에 숫자 (횟수 그래프)
 * yTicks    왼쪽 눈금 값 (예: [0, 50, …, 250]). 없으면 눈금을 그리지 않아요
 * bands     혈당 구간 바탕 띠와 목표 70 · 180 초록 선
 * label     화면 읽기 프로그램이 읽을 그래프 설명
 */
export default function SlotBarChart({ values, max, barClass, showValues = false, yTicks = null, bands = false, height = 300, label }) {
  // 값 → 바닥에서 몇 % 높이인지 (넘치면 맨 위에 맞춤)
  const pct = (v) => `${Math.min(v / max, 1) * 100}%`;
  const top = showValues ? 24 : 8; // 막대가 꽉 차도 위 숫자가 잘리지 않게
  const axis = { fontSize: AXIS, lineHeight: "16px" };

  return (
    <figure role="img" aria-label={label} className={`flex ${yTicks ? "" : "px-lg"}`}>
      {yTicks && (
        <div className="relative w-[28px] shrink-0" style={{ height }} aria-hidden>
          <div className="absolute inset-x-0 bottom-0" style={{ top }}>
            {yTicks.map((v) => (
              <span key={v} className="absolute right-[5px] translate-y-1/2 text-muted" style={{ ...axis, bottom: pct(v) }}>
                {v}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="min-w-0 flex-1" aria-hidden>
        <div className="relative isolate border-b border-line-strong" style={{ height }}>
          <div className="absolute inset-x-0 bottom-0" style={{ top }}>
            {bands &&
              BANDS.filter(([from]) => from < max).map(([from, to, color]) => (
                <span
                  key={from}
                  className="absolute inset-x-0"
                  style={{ bottom: pct(from), height: `${((Math.min(to, max) - from) / max) * 100}%`, background: color }}
                />
              ))}
            <div className="absolute inset-0 flex items-end">
              {values.map((v, i) => (
                <div key={i} className="flex h-full flex-1 flex-col items-center justify-end">
                  {v !== null && v > 0 && (
                    <>
                      {showValues && (
                        <span className="pb-xs font-bold text-ink" style={{ fontSize: 14, lineHeight: "16px" }}>
                          {v}
                        </span>
                      )}
                      <span className={`z-[1] block w-3/5 max-w-[24px] rounded-t-sm ${barClass}`} style={{ height: pct(v) }} />
                    </>
                  )}
                </div>
              ))}
            </div>
            {bands &&
              TARGET.map((v) => (
                <span
                  key={v}
                  className="pointer-events-none absolute inset-x-0 z-10 border-t-2 border-ok-text"
                  style={{ bottom: pct(v) }}
                />
              ))}
          </div>
        </div>

        {/* 아래 눈금 0시 · 3시 … 24시 (칸 경계에 맞춤) */}
        <div className="relative h-[28px]">
          {SLOT_TICKS.map((h, i) => {
            const last = i === SLOT_TICKS.length - 1;
            return (
              <span
                key={h}
                className={`absolute top-sm whitespace-nowrap text-muted ${last && yTicks ? "-translate-x-full" : "-translate-x-1/2"}`}
                style={{ ...axis, fontSize: 11, left: `${(i / (SLOT_TICKS.length - 1)) * 100}%` }}
              >
                {h}시
              </span>
            );
          })}
        </div>
      </div>
    </figure>
  );
}
