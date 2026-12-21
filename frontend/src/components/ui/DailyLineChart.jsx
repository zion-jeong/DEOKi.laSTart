import { useEffect, useRef, useState } from "react";

import { clockText, STATES, stateOf } from "../../pages/senior/dailyReport.js";

/*
 * 하루 혈당 꺾은선 그래프 (라이브러리 없이 SVG로 그려요)
 * Figma: 하루 혈당 변화 / 하루 혈당 변화_점 누름
 *
 * points    dailyPoints()가 만든 점 [{ minute, value, at }] (오래된 것부터)
 * highlight 처음에 표시해 둘 점 번호 (말풍선 없이 세로 점선과 점만). 없으면 null
 *
 * 세로 50~300, 가로 0시~24시. 목표 범위 70·180에 초록 점선.
 * 선 위를 누르거나 끌면 가장 가까운 시각에 세로 점선 · 점 · 말풍선이 나와요.
 */
const HEIGHT = 340;
const PAD = { top: 12, right: 12, bottom: 30, left: 36 };
const Y_MIN = 50;
const Y_MAX = 300;
const Y_TICKS = [50, 100, 150, 200, 250, 300];
const X_TICKS = [0, 6, 12, 18, 24];
const TARGET = [70, 180];
const GAP_MINUTES = 15; // 기록이 15분 넘게 비면 선을 끊어요

const LINE = "var(--color-brand)";
const GRID = "var(--color-line)";
const TEXT = "var(--color-muted)";
const OK = "var(--color-ok)";

const DOT_CLASS = { target: "bg-ok", high: "bg-glucose-high", low: "bg-glucose-low" };

function linePath(points, x, y) {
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

export default function DailyLineChart({ points, highlight = null, label }) {
  const box = useRef(null);
  const [width, setWidth] = useState(0);
  const [selected, setSelected] = useState(null); // 누른 점 번호 (말풍선 표시)

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);

  const right = width - PAD.right;
  const bottom = HEIGHT - PAD.bottom;
  const x = (minute) => PAD.left + (minute / (24 * 60)) * (right - PAD.left);
  const y = (value) => {
    const v = Math.min(Math.max(value, Y_MIN), Y_MAX); // 범위를 넘으면 위·아래 끝에 맞춤
    return bottom - ((v - Y_MIN) / (Y_MAX - Y_MIN)) * (bottom - PAD.top);
  };

  const markIndex = selected ?? highlight;
  const mark = markIndex === null ? null : points[Math.min(markIndex, points.length - 1)];
  const bubble = selected === null ? null : mark;

  const selectNearest = (event) => {
    const left = event.clientX - event.currentTarget.getBoundingClientRect().left;
    let nearest = 0;
    points.forEach((p, i) => {
      if (Math.abs(x(p.minute) - left) < Math.abs(x(points[nearest].minute) - left)) nearest = i;
    });
    setSelected(nearest);
  };

  const moveByKey = (event) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!step) return;
    event.preventDefault();
    setSelected((i) => Math.min(points.length - 1, Math.max(0, (i ?? highlight ?? 0) + step)));
  };

  // 말풍선 가로 위치: 점 위 가운데, 화면 밖으로 나가지 않게
  const BUBBLE_W = 168;
  const bubbleLeft = bubble ? Math.min(Math.max(x(bubble.minute) - BUBBLE_W / 2, 0), width - BUBBLE_W) : 0;

  return (
    <div ref={box} className="relative">
      {width > 0 && (
        <svg
          width={width}
          height={HEIGHT}
          role="img"
          aria-label={`${label} 왼쪽·오른쪽 화살표로 시각별 값을 볼 수 있어요.`}
          tabIndex={0}
          className="block touch-pan-y outline-none focus-visible:ring-2 focus-visible:ring-brand"
          onPointerDown={selectNearest}
          onPointerMove={(e) => (e.buttons > 0 || e.pointerType === "mouse") && selectNearest(e)}
          onPointerLeave={(e) => e.pointerType === "mouse" && setSelected(null)}
          onBlur={() => setSelected(null)}
          onKeyDown={moveByKey}
        >
          {/* 세로 눈금과 옅은 가로 점선 */}
          {Y_TICKS.map((v) => (
            <g key={v}>
              <line x1={PAD.left} x2={right} y1={y(v)} y2={y(v)} stroke={GRID} strokeDasharray="4 4" />
              <text x={PAD.left - 8} y={y(v) + 4} textAnchor="end" fontSize="13" fill={TEXT}>
                {v}
              </text>
            </g>
          ))}

          {/* 아래 축과 0 · 6 · 12 · 18 · 24시 */}
          <line x1={PAD.left} x2={right} y1={bottom} y2={bottom} stroke="var(--color-line-strong)" />
          {X_TICKS.map((h) => (
            <text key={h} x={x(h * 60)} y={HEIGHT - 8} textAnchor="middle" fontSize="13" fill={TEXT}>
              {h}시
            </text>
          ))}

          {/* 목표 범위 70 · 180 초록 점선 */}
          {TARGET.map((v) => (
            <line key={v} x1={PAD.left} x2={right} y1={y(v)} y2={y(v)} stroke={OK} strokeWidth="2" strokeDasharray="6 4" />
          ))}

          <path
            d={linePath(points, x, y)}
            fill="none"
            stroke={LINE}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {mark && (
            <>
              <line
                x1={x(mark.minute)}
                x2={x(mark.minute)}
                y1={PAD.top}
                y2={bottom}
                stroke={TEXT}
                strokeDasharray="3 3"
              />
              <circle cx={x(mark.minute)} cy={y(mark.value)} r="6" fill={LINE} stroke="#fff" strokeWidth="2" />
            </>
          )}
        </svg>
      )}

      {/* 말풍선 "08:00 / ● 179 mg/dL · 목표 범위 안" */}
      {bubble && (
        <div
          className="pointer-events-none absolute top-0 flex flex-col gap-xs rounded-lg border border-line bg-page px-md py-sm shadow-[0_2px_8px_#0000001f]"
          style={{ left: bubbleLeft, width: BUBBLE_W }}
        >
          <span className="text-caption text-muted">{clockText(bubble.at)}</span>
          <span className="flex items-center gap-xs text-caption font-bold text-ink">
            <span className={`size-[8px] shrink-0 rounded-full ${DOT_CLASS[stateOf(bubble.value)]}`} aria-hidden />
            {bubble.value} mg/dL · {STATES[stateOf(bubble.value)]}
          </span>
        </div>
      )}

      {/* 화면 읽기 프로그램용: 고른 값 읽어 주기 */}
      <p aria-live="polite" className="sr-only">
        {bubble ? `${clockText(bubble.at)} ${bubble.value} mg/dL ${STATES[stateOf(bubble.value)]}` : ""}
      </p>
    </div>
  );
}
