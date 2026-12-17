import { useEffect, useRef, useState } from "react";

import { formatDateTime, formatTime, readingText } from "./format.js";

const LINE = "#2a78d6";
const HEIGHT = 260;
const PAD = { top: 16, right: 16, bottom: 34, left: 46 };
const HOUR = 60 * 60 * 1000;
// 5분 간격 기록이 세 번 빠지면 이어진 것처럼 보이지 않게 선을 끊는다.
const GAP = 15 * 60 * 1000;

function linePath(points, x, y) {
  let path = "";
  let previous = null;
  for (const point of points) {
    if (point.value !== null) {
      const connected = previous !== null && point.time - previous.time <= GAP;
      path += `${connected ? "L" : "M"}${x(point.time).toFixed(1)} ${y(point.value).toFixed(1)}`;
      // 앞뒤가 끊긴 기록도 점으로 보이게 길이 0인 선을 긋는다.
      if (!connected) path += "h0";
    }
    previous = point.value === null ? null : point;
  }
  return path;
}

function timeTicks(start, end, width) {
  const step = [1, 2, 3, 4, 6, 8, 12, 24, 48, 96, 168].find((hours) => ((end - start) / (hours * HOUR)) * 64 <= width);
  const size = (step ?? 336) * HOUR;
  const first = new Date(start);
  first.setHours(0, 0, 0, 0);
  const ticks = [];
  for (let time = first.getTime(); time <= end; time += size) if (time >= start) ticks.push(time);
  return ticks;
}

/** readings: 최신순 혈당 기록 */
export default function GlucoseChart({ readings }) {
  const box = useRef(null);
  const [width, setWidth] = useState(0);
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);

  const points = readings
    .map((reading) => ({ reading, time: Date.parse(reading.measured_at), value: reading.value_mg_dl }))
    .reverse();
  const values = points.flatMap((point) => (point.value === null ? [] : [point.value]));
  const start = points[0].time;
  const end = Math.max(points.at(-1).time, start + HOUR);
  const top = Math.max(200, Math.ceil(Math.max(0, ...values) / 50) * 50);
  const right = width - PAD.right;
  const bottom = HEIGHT - PAD.bottom;
  const x = (time) => PAD.left + ((time - start) / (end - start)) * (right - PAD.left);
  const y = (value) => bottom - (value / top) * (bottom - PAD.top);

  const active = selected === null ? null : points[Math.min(selected, points.length - 1)];
  const last = points.at(-1);

  const selectNearest = (event) => {
    const left = event.clientX - event.currentTarget.getBoundingClientRect().left;
    let nearest = 0;
    points.forEach((point, index) => {
      if (Math.abs(x(point.time) - left) < Math.abs(x(points[nearest].time) - left)) nearest = index;
    });
    setSelected(nearest);
  };

  const moveByKey = (event) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!step) return;
    event.preventDefault();
    setSelected((index) => Math.min(points.length - 1, Math.max(0, (index ?? points.length) + step)));
  };

  return (
    <div ref={box} className="relative">
      {width > 0 && (
        <svg
          width={width}
          height={HEIGHT}
          role="img"
          aria-label={`혈당 추이 그래프. ${formatDateTime(points[0].reading.measured_at)}부터 ${formatDateTime(last.reading.measured_at)}까지 ${points.length}건. 왼쪽과 오른쪽 화살표로 값을 볼 수 있습니다.`}
          tabIndex={0}
          className="block touch-pan-y"
          onPointerMove={selectNearest}
          onPointerDown={selectNearest}
          onPointerLeave={(event) => event.pointerType === "mouse" && setSelected(null)}
          onBlur={() => setSelected(null)}
          onKeyDown={moveByKey}
        >
          {Array.from({ length: top / 50 + 1 }, (_, index) => index * 50).map((tick) => (
            <g key={tick}>
              <line x1={PAD.left} x2={right} y1={y(tick)} y2={y(tick)} stroke="#e1e9e7" />
              <text x={PAD.left - 8} y={y(tick) + 5} textAnchor="end" fontSize="14" fill="#50645f">
                {tick}
              </text>
            </g>
          ))}
          {timeTicks(start, end, right - PAD.left).map((tick) => (
            <text
              key={tick}
              x={Math.min(Math.max(x(tick), PAD.left + 18), right - 18)}
              y={HEIGHT - 10}
              textAnchor="middle"
              fontSize="14"
              fill="#50645f"
            >
              {formatTime(tick)}
            </text>
          ))}
          <path
            d={linePath(points, x, y)}
            fill="none"
            stroke={LINE}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {!active && last.value !== null && (
            <circle cx={x(last.time)} cy={y(last.value)} r="5" fill={LINE} stroke="#fff" strokeWidth="2" />
          )}
          {active && (
            <>
              <line x1={x(active.time)} x2={x(active.time)} y1={PAD.top} y2={bottom} stroke="#50645f" />
              {active.value !== null && (
                <circle cx={x(active.time)} cy={y(active.value)} r="5" fill={LINE} stroke="#fff" strokeWidth="2" />
              )}
            </>
          )}
        </svg>
      )}
      <p aria-live="polite" className="mt-2 min-h-7 text-center tabular-nums">
        {active
          ? `${formatDateTime(active.reading.measured_at)} · ${readingText(active.reading)}`
          : "그래프를 누르면 그 시각의 값이 보입니다."}
      </p>
    </div>
  );
}
