import { SLOT_TICKS } from "../../pages/senior/timeSlots.js";

/*
 * 하루 3시간 × 8칸 세로 막대그래프 (라이브러리 없이 div로 그려요)
 * Figma: 보고서_저혈당횟수 · 고혈당횟수 · 평균혈당
 *
 * values    칸마다 값 8개. null이면 막대를 그리지 않아요
 * max       막대 맨 위가 뜻하는 값
 * barClass  막대 색 (예: "bg-brand")
 * showValues 막대 위에 숫자 (횟수 그래프)
 * yTicks    왼쪽 눈금 값 (예: [0, 50, …, 250]). 없으면 눈금을 그리지 않아요
 * guides    초록 점선을 그을 값 (예: [70, 180]). 막대 위에 보여요
 * label     화면 읽기 프로그램이 읽을 그래프 설명
 */
export default function SlotBarChart({
  values,
  max,
  barClass,
  showValues = false,
  yTicks = null,
  guides = [],
  height = 260,
  label,
}) {
  // 값 → 바닥에서 몇 % 높이인지 (넘치면 맨 위에 맞춤)
  const pct = (v) => `${Math.min(v / max, 1) * 100}%`;
  // 숫자가 들어갈 위쪽 여백 (막대가 꽉 차도 숫자가 잘리지 않게)
  const top = showValues ? 24 : 8;

  return (
    <figure role="img" aria-label={label} className="flex">
      {yTicks && (
        <div className="relative w-[32px] shrink-0" style={{ height }} aria-hidden>
          <div className="absolute inset-x-0 bottom-0" style={{ top }}>
            {yTicks.map((v) => (
              <span
                key={v}
                className="absolute right-sm translate-y-1/2 text-caption text-muted"
                style={{ bottom: pct(v) }}
              >
                {v}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="min-w-0 flex-1" aria-hidden>
        <div className="relative isolate border-b border-muted/40" style={{ height }}>
          <div className="absolute inset-x-0 bottom-0" style={{ top }}>
            {/* 가로 보조선 (눈금마다 옅은 점선) */}
            {yTicks
              ?.filter((v) => v > 0)
              .map((v) => (
                <span
                  key={v}
                  className="absolute inset-x-0 border-t border-dashed border-line"
                  style={{ bottom: pct(v) }}
                />
              ))}

            {/* 막대 8개 */}
            <div className="absolute inset-0 flex items-end">
              {values.map((v, i) => (
                <div key={i} className="flex h-full flex-1 flex-col items-center justify-end">
                  {v !== null && v > 0 && (
                    <>
                      {showValues && <span className="pb-xs text-caption font-bold text-ink">{v}</span>}
                      <span
                        className={`block w-3/5 max-w-[24px] rounded-t-sm ${barClass}`}
                        style={{ height: pct(v) }}
                      />
                    </>
                  )}
                </div>
              ))}
            </div>

            {/* 목표 범위 초록 점선 — 막대보다 위에 보이게 */}
            {guides.map((v) => (
              <span
                key={v}
                className="pointer-events-none absolute inset-x-0 z-10 border-t-2 border-dashed border-ok"
                style={{ bottom: pct(v) }}
              />
            ))}
          </div>
        </div>

        {/* 아래 눈금 0시 · 3시 … 24시 (칸 경계에 맞춤) */}
        <div className="relative h-[24px]">
          {SLOT_TICKS.map((h, i) => (
            <span
              key={h}
              className="absolute top-xs -translate-x-1/2 text-caption whitespace-nowrap text-muted"
              style={{ left: `${(i / (SLOT_TICKS.length - 1)) * 100}%` }}
            >
              {h}시
            </span>
          ))}
        </div>
      </div>
    </figure>
  );
}
