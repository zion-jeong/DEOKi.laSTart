import { LIMITS, slotLabel } from "../senior/timeSlots.js";
import { DIABETES_TYPES } from "../HealthPage.jsx";

const [W, H, LEFT, BOTTOM] = [680, 220, 40, 26];
const [Y_MIN, Y_MAX] = [40, 260];
const LINES = [54, 70, 100, 140, 180, 250];

const mark = (value) => {
  if (value > LIMITS.high.limit) return "▲ ";
  if (value < LIMITS.low.limit) return "▼ ";
  return "";
};
const cell = "border border-[#999] px-[4px] py-[3px] text-center";

/* 병원에 내는 종이 (A4 세로). 흑백으로 뽑아도 읽히게 색 대신 ▲ ▼ 와 굵기로 표시해요 */
export default function HospitalSheet({ report, health, name, period }) {
  const kpis = [
    ["평균 혈당 · GMI", `${report.average} mg/dL`, `GMI ${report.gmi}%`],
    ["목표 범위 (70~180)", `${report.target}%`, `높음 ${report.high}% · 낮음 ${report.low}%`],
    ["저혈당 (70 미만)", `${report.lows}회`, `54 미만 ${report.veryLows}회`],
    ["고혈당 (180 초과)", `${report.highs}회`, `기록률 ${report.recorded}%`],
  ];
  const person = health
    ? `만 ${health.age}세 / ${health.gender === "male" ? "남" : "여"} · ${DIABETES_TYPES.find((t) => t.value === health.diabetes_type)?.label}`
    : "";

  return (
    <article className="flex flex-col gap-[14px] text-[12px] leading-[1.4] text-black">
      <header className="border-b-2 border-black pb-[8px]">
        <h2 className="text-[20px] font-bold">혈당 자가관리 경과 리포트 (진료 참고용)</h2>
        <p className="mt-[4px]">
          <b>{name}</b> {person}
        </p>
        <p>조회 기간 {period}</p>
      </header>
      <div className="grid grid-cols-4 gap-[8px]">
        {kpis.map(([title, value, sub]) => (
          <div key={title} className="border border-[#999] p-[8px]">
            <p>{title}</p>
            <p className="text-[20px] font-bold">{value}</p>
            <p>{sub}</p>
          </div>
        ))}
      </div>
      <section>
        <h3 className="mb-[4px] text-[14px] font-bold">시간대별 평균 혈당 (음영: 목표 70~180 mg/dL)</h3>
        <SlotChart slots={report.slots} />
      </section>
      <section>
        <h3 className="mb-[4px] text-[14px] font-bold">날짜별 혈당 · 복약 (mg/dL)</h3>
        <table className="w-full border-collapse text-[11px]">
          <thead>
            <tr className="bg-[#eee]">
              <th className={cell}>날짜</th>
              {report.slots.map((_, i) => (
                <th key={slotLabel(i)} className={cell}>
                  {slotLabel(i).replaceAll("시", "")}시
                </th>
              ))}
              <th className={cell}>평균</th>
              <th className={cell}>최고</th>
              <th className={cell}>최저</th>
              <th className={cell}>복약</th>
            </tr>
          </thead>
          <tbody>
            {report.rows.map((row) => (
              <tr key={row.key} className="break-inside-avoid">
                <th className={cell}>{row.key.slice(5)}</th>
                {[...row.slots, row.average, row.high, row.low].map((value, i) => (
                  <td key={i} className={`${cell} ${value !== null && mark(value) ? "font-bold" : ""}`}>
                    {value === null ? "–" : `${mark(value)}${value}`}
                  </td>
                ))}
                <td className={cell}>{row.medicine}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-[4px]">▲ 180 초과 · ▼ 70 미만 · – 기록 없음</p>
      </section>
      <footer className="border-t border-black pt-[6px]">
        DEOKi · 이 자료는 앱에 모인 기록으로 만든 진료 참고용이며 진단이 아닙니다. GMI는 평균 혈당으로 어림한 값입니다.
      </footer>
    </article>
  );
}

function SlotChart({ slots }) {
  const y = (v) => (H - BOTTOM) * (1 - (Math.min(Y_MAX, Math.max(Y_MIN, v)) - Y_MIN) / (Y_MAX - Y_MIN));
  const step = (W - LEFT) / slots.length;
  const points = slots.flatMap((v, i) => (v === null ? [] : [{ v, x: LEFT + step * (i + 0.5), y: y(v) }]));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="시간대별 평균 혈당">
      <rect x={LEFT} y={y(180)} width={W - LEFT} height={y(70) - y(180)} fill="#e8e8e8" />
      {LINES.map((v) => (
        <g key={v}>
          <line x1={LEFT} x2={W} y1={y(v)} y2={y(v)} stroke="#888" strokeWidth={v === 70 || v === 180 ? 1.2 : 0.5} strokeDasharray={v === 70 || v === 180 ? "" : "2 3"} />
          <text x={LEFT - 6} y={y(v) + 4} fontSize="11" textAnchor="end">
            {v}
          </text>
        </g>
      ))}
      <polyline points={points.map((p) => `${p.x},${p.y}`).join(" ")} fill="none" stroke="#000" strokeWidth="2" />
      {points.map((p) => (
        <g key={p.x}>
          <circle cx={p.x} cy={p.y} r="3.5" />
          <text x={p.x} y={p.y - 8} fontSize="12" fontWeight="700" textAnchor="middle">
            {mark(p.v)}
            {p.v}
          </text>
        </g>
      ))}
      {slots.map((_, i) => (
        <text key={slotLabel(i)} x={LEFT + step * (i + 0.5)} y={H - 8} fontSize="11" textAnchor="middle">
          {slotLabel(i)}
        </text>
      ))}
    </svg>
  );
}
