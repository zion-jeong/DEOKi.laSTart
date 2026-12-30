import { useEffect, useRef, useState } from "react";

import { clockText } from "../../pages/senior/dailyReport.js";
import { levelText } from "../../pages/senior/glucoseText.js";
import { careLevelOf } from "../../pages/caregiver/level.js";
import { AXIS, BANDS, TARGET } from "./bands.js";

const HEIGHT = 330;
const PAD = { top: 10, bottom: 28, left: 28 };
const Y_MIN = 40;
const Y_MAX = 300;
const Y_TICKS = [50, 100, 150, 200, 250, 300];
const SENIOR = { ticks: Y_TICKS, bands: BANDS, line: "var(--color-data)" };
const CARE = { ticks: TARGET, bands: [[...TARGET, "var(--color-band-care)"]], line: "var(--color-brand-dark)" };
const LEVEL_FILL = { ok: "var(--color-ok-text)", warn: "var(--color-warn)", danger: "var(--color-sos)" };
const DAY = 24 * 60;
const GAP_MINUTES = 15; // 기록이 15분 넘게 비면 선을 끊어요
const EDGE = 14; // 24시 글자와 마지막 점이 잘리지 않게 오른쪽에 두는 여백
const TICK_STEP = { 1: 15, 6: 60, 24: 360 };

const bottom = HEIGHT - PAD.bottom;
const y = (value) => {
  const v = Math.min(Math.max(value, Y_MIN), Y_MAX); // 범위를 넘으면 위·아래 끝에 맞춰요
  return bottom - ((v - Y_MIN) / (Y_MAX - Y_MIN)) * (bottom - PAD.top);
};

function linePath(points, x) {
  let path = "";
  let prev = null;
  for (const p of points) {
    const connected = prev !== null && p.minute - prev.minute <= GAP_MINUTES;
    path += `${connected ? "L" : "M"}${x(p.minute).toFixed(1)} ${y(p.value).toFixed(1)}`;
    if (!connected) path += "h0"; // 혼자 떨어진 기록도 점으로 보이게
    prev = p;
  }
  return path;
}

const tickText = (minute, hours) => {
  const h = Math.floor(minute / 60);
  if (hours === 24) return `${h}시`;
  if (hours === 1) return `${h}:${String(minute % 60).padStart(2, "0")}`;
  if (h === 0 || h === 24) return "밤 12시";
  if (h === 12) return "낮 12시";
  return h < 12 ? `오전 ${h}시` : `오후 ${h - 12}시`;
};

/*
 * 하루 혈당 그래프 (라이브러리 없이 SVG, Figma: 하루 혈당 변화)
 *
 * points  [{ minute, value, at }] (오래된 것부터)
 * mode    "line" 측정기 기록(꺾은선, 옆으로 넘겨 봐요) · "dots" 직접 입력(점)
 * hours   line에서 한 화면에 보일 시간 (1 · 6 · 24)
 * isToday 마지막 점 아래에 "현재 시각"
 * guardian 보호자 모양 (Figma A′): 목표 범위 띠 하나, 눈금 70 · 180, 가장 높은 값 표시, 아래 밀기 막대
 * marks   [{ minute, label }] 세로선으로 보여줄 일정 (24시간일 때만)
 * onAway(boolean) 마지막 시각에서 멀리 넘겨 봤는지. backKey를 바꾸면 마지막 시각으로 돌아와요
 */
export default function DayChart({ points, mode = "line", hours = 24, isToday = false, guardian = false, marks = [], onAway, backKey, label }) {
  const box = useRef(null);
  const scroller = useRef(null);
  const [view, setView] = useState(0);
  const [selected, setSelected] = useState(null);
  const [left, setLeft] = useState(0);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setView(entry.contentRect.width - PAD.left));
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);

  const width = (view - EDGE) * (24 / hours) + EDGE;
  const x = (minute) => (minute / DAY) * (width - EDGE);
  const last = points[points.length - 1];

  // 처음과 시간 폭을 바꿀 때 마지막 기록이 오른쪽 끝에 오게
  const lastX = view > 0 ? x(last.minute) : 0;
  const home = Math.max(0, lastX - view + EDGE);
  useEffect(() => {
    scroller.current?.scrollTo({ left: home, behavior: backKey ? "smooth" : "auto" });
    // 새 기록이 들어와도 보고 있던 자리는 그대로 둬요
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hours, view > 0, backKey]);

  const look = guardian ? CARE : SENIOR;
  const wide = mode === "dots" || hours === 24;
  const peak = guardian && wide ? peakOf(points) : null;
  const lines = wide ? spread(marks, x) : [];

  const nearest = (event) => {
    const left = event.clientX - event.currentTarget.getBoundingClientRect().left;
    let best = 0;
    points.forEach((p, i) => {
      if (Math.abs(x(p.minute) - left) < Math.abs(x(points[best].minute) - left)) best = i;
    });
    setSelected(best);
  };
  const byKey = (event) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const next = Math.min(points.length - 1, Math.max(0, (selected ?? points.length - 1) + step));
    setSelected(next);
    scroller.current.scrollTo({ left: x(points[next].minute) - view / 2 });
  };

  const mark = selected === null ? null : points[Math.min(selected, points.length - 1)];
  const scale = mode === "dots" ? 24 : hours;
  const step = guardian && scale === 6 ? 120 : TICK_STEP[scale]; // 보호자는 글자가 겹치지 않게 2시간마다
  const ticks = Array.from({ length: DAY / step + 1 }, (_, i) => i * step);
  const nowLabel = isToday && mode === "line" && hours !== 24;

  return (
    <div>
    <div ref={box} className="relative flex" style={{ height: HEIGHT }}>
      <svg width={PAD.left} height={HEIGHT} className="shrink-0" aria-hidden>
        {look.ticks.map((v) => (
          <text key={v} x={PAD.left - 5} y={y(v) + 4} textAnchor="end" fontSize={AXIS} fill="var(--color-muted)">
            {v}
          </text>
        ))}
      </svg>
      <div
        ref={scroller}
        onScroll={(e) => {
          setLeft(e.currentTarget.scrollLeft);
          onAway?.(Math.abs(e.currentTarget.scrollLeft - home) > view / 6);
        }}
        className="no-scrollbar relative min-w-0 flex-1 overflow-x-auto overflow-y-hidden"
      >
        {view > 0 && (
          <svg
            width={width}
            height={HEIGHT}
            role="img"
            aria-label={`${label} 왼쪽 · 오른쪽 화살표로 시각별 값을 볼 수 있어요.`}
            tabIndex={0}
            className="block cursor-pointer outline-none"
            onClick={nearest}
            onKeyDown={byKey}
          >
            {look.bands.map(([from, to, color]) => (
              <rect key={from} x={0} width={width} y={y(to)} height={Math.max(0, y(from) - y(to))} fill={color} />
            ))}
            {!guardian && TARGET.map((v) => (
              <line key={v} x1={0} x2={width} y1={y(v)} y2={y(v)} stroke="var(--color-ok-text)" strokeWidth="2" />
            ))}
            {lines.map((m) => (
              <g key={`${m.minute}${m.label}`}>
                <line x1={x(m.minute)} x2={x(m.minute)} y1={PAD.top} y2={bottom} stroke="var(--color-card-line)" strokeWidth="1.5" />
                <text x={x(m.minute) + 3} y={PAD.top + 14} fontSize="11" fontWeight="700" fill="var(--color-brand-dark)">
                  {m.label}
                </text>
              </g>
            ))}
            {ticks.map((m) => {
              const hidden = nowLabel && Math.abs(x(m) - lastX) < (guardian ? 72 : 50);
              return hidden ? null : (
                <text
                  key={m}
                  x={Math.min(Math.max(x(m), m === 0 ? 0 : 12), width - 1)}
                  y={HEIGHT - 8}
                  textAnchor={m === 0 ? "start" : m === DAY ? "end" : "middle"}
                  fontSize={AXIS}
                  fill="var(--color-muted)"
                >
                  {tickText(m, mode === "dots" ? 24 : hours)}
                </text>
              );
            })}
            {nowLabel && (
              <text
                x={guardian ? Math.max(lastX + 8, 52) : Math.min(Math.max(lastX, 26), width - 26)}
                y={HEIGHT - 8}
                textAnchor={guardian ? "end" : "middle"}
                fontSize={AXIS}
                fontWeight="700"
                fill="var(--color-ink)"
              >
                현재 시각
              </text>
            )}
            {mode === "line" ? (
              <>
                <path
                  d={linePath(points, x)}
                  fill="none"
                  stroke={look.line}
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {guardian &&
                  hours === 1 &&
                  points.map((p) => (
                    <circle key={p.at} cx={x(p.minute)} cy={y(p.value)} r="3" fill={look.line} stroke="var(--color-page)" strokeWidth="1.5" />
                  ))}
                <circle
                  cx={lastX}
                  cy={y(last.value)}
                  r="6"
                  fill={guardian ? LEVEL_FILL[careLevelOf(last.value).status] : look.line}
                  stroke="var(--color-page)"
                  strokeWidth="2.5"
                />
              </>
            ) : (
              points.map((p) => (
                <circle key={p.at} cx={x(p.minute)} cy={y(p.value)} r="7" fill={look.line} stroke="var(--color-page)" strokeWidth="1.5" />
              ))
            )}
            {peak && !mark && <Peak cx={Math.min(x(peak.minute), width - 34)} cy={y(peak.value)} point={peak} />}
            {mark && <Mark cx={x(mark.minute)} cy={y(mark.value)} mark={mark} width={width} guardian={guardian} />}
          </svg>
        )}
      </div>
      <p aria-live="polite" className="sr-only">
        {mark ? `${clockText(mark.at)} ${mark.value} mg/dL ${levelText(mark.value, guardian)}` : ""}
      </p>
    </div>
    {guardian && !wide && view > 0 && (
      <div className="pl-[28px]" aria-hidden>
        <div className="relative h-[6px] rounded-full bg-card-line">
          <span
            className="absolute inset-y-0 rounded-full bg-brand"
            style={{ left: `${(left / width) * 100}%`, width: `${(view / width) * 100}%`, minWidth: 16 }}
          />
        </div>
        <p className="mt-xs text-[0.6875rem] text-muted">그래프를 옆으로 밀어 보세요</p>
      </div>
    )}
    </div>
  );
}

/** 목표를 벗어난 가장 높은 값(없으면 가장 낮은 값). 목표 안에만 있었으면 null */
function peakOf(points) {
  const top = points.reduce((a, b) => (b.value > a.value ? b : a));
  if (top.value > TARGET[1]) return top;
  const low = points.reduce((a, b) => (b.value < a.value ? b : a));
  return low.value < TARGET[0] ? low : null;
}

/** 글자가 겹치지 않게 너무 가까운 일정은 앞의 것만 */
function spread(marks, x) {
  const kept = [];
  for (const m of marks) if (kept.length === 0 || x(m.minute) - x(kept.at(-1).minute) > 44) kept.push(m);
  return kept;
}

function Peak({ cx, cy, point }) {
  const { status } = careLevelOf(point.value);
  const top = point.value > TARGET[1] ? cy - 22 : cy + 12;
  return (
    <g pointerEvents="none" fill={LEVEL_FILL[status]}>
      <path d={status === "warn" ? "M5 .8 10 9.4H0Z" : "M5 0 10 5 5 10 0 5Z"} transform={`translate(${cx - 5} ${top})`} />
      <text x={cx + 9} y={top + 10} fontSize="12" fontWeight="700">
        {point.value}
      </text>
    </g>
  );
}

/** 누른 점: 세로줄 · 동그라미 · 갈색 말풍선 */
function Mark({ cx, cy, mark, width, guardian }) {
  const w = 128;
  const h = 52;
  const right = cx + 12 + w < width;
  const left = right ? cx + 12 : Math.max(0, cx - w - 12);
  const top = Math.min(Math.max(cy - h - 8, PAD.top), bottom - h);
  return (
    <g pointerEvents="none">
      <line x1={cx} x2={cx} y1={PAD.top} y2={bottom} stroke="var(--color-data)" strokeWidth="1.5" />
      <circle cx={cx} cy={cy} r="7" fill="var(--color-page)" stroke="var(--color-data)" strokeWidth="3" />
      <rect x={left} y={top} width={w} height={h} rx="10" fill="var(--color-data)" />
      <text x={left + 12} y={top + 20} fontSize="13" fill="#fff">
        {clockText(mark.at)} · {levelText(mark.value, guardian)}
      </text>
      <text x={left + 12} y={top + 41} fontSize="17" fontWeight="700" fill="#fff">
        {mark.value} mg/dL
      </text>
    </g>
  );
}
