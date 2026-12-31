import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";

import { useEscape } from "../../components/ui/BottomSheet.jsx";
import { IconButton } from "../../components/ui/TopBar.jsx";
import { shiftDay, todayKey } from "../senior/dailyReport.js";
import { formatDateKey } from "../senior/sensorUsage.js";

const WEEK = ["일", "월", "화", "수", "목", "금", "토"];
const pad = (n) => String(n).padStart(2, "0");
const MAX_DAYS = 90;

/*
 * 날짜 줄 아래로 펼쳐지는 달력 (Figma A′: 보고서 날짜 고르기). 시작한 날 → 끝난 날 순서로 눌러요. 최대 90일
 */
export default function RangeCalendar({ from, to, onPick, onClose }) {
  const today = todayKey();
  const [month, setMonth] = useState(to.slice(0, 7));
  const [start, setStart] = useState(null); // 시작한 날만 고른 상태
  useEscape(true, onClose);

  const [y, m] = month.split("-").map(Number);
  const first = new Date(y, m - 1, 1).getDay();
  const count = new Date(y, m, 0).getDate();
  const move = (n) => {
    const d = new Date(y, m - 1 + n, 1);
    setMonth(`${d.getFullYear()}-${pad(d.getMonth() + 1)}`);
  };
  const [a, b] = start ? [start, start] : [from, to];

  const tap = (key) => {
    if (!start) return setStart(key);
    const [low, high] = [start, key].sort();
    const limit = shiftDay(low, MAX_DAYS - 1);
    return onPick(low, high > limit ? limit : high);
  };

  return (
    <>
      <button type="button" aria-label="달력 닫기" tabIndex={-1} onClick={onClose} className="fixed inset-0 -z-10 mx-auto max-w-[448px] cursor-default bg-dim" />
      <section role="dialog" aria-label="보고서 날짜 고르기" className="absolute inset-x-0 top-full rounded-b-3xl bg-subtle px-lg pt-sm pb-lg shadow-[0_8px_16px_#0000001f]">
        <div className="flex items-center justify-between">
          <IconButton label="지난달" onClick={() => move(-1)}>
            <ChevronLeft size={22} />
          </IconButton>
          <h2 className="text-body font-bold text-ink" aria-live="polite">
            {y}년 {m}월
          </h2>
          <IconButton label="다음 달" onClick={() => move(1)} disabled={month >= today.slice(0, 7)} className="disabled:text-line-strong">
            <ChevronRight size={22} />
          </IconButton>
        </div>
        <div className="grid grid-cols-7 gap-y-xs text-center">
          {WEEK.map((w) => (
            <span key={w} className="py-xs text-caption text-muted">
              {w}
            </span>
          ))}
          {Array.from({ length: count }, (_, i) => {
            const key = `${month}-${pad(i + 1)}`;
            const edge = key === a || key === b;
            const inside = key > a && key < b;
            return (
              <button
                key={key}
                type="button"
                disabled={key > today}
                aria-label={formatDateKey(key)}
                aria-pressed={edge || inside}
                onClick={() => tap(key)}
                style={i === 0 ? { gridColumnStart: first + 1 } : undefined}
                className={`min-h-[40px] cursor-pointer text-body font-medium disabled:cursor-default disabled:text-ink-disabled ${
                  edge ? "rounded-xl bg-brand font-bold text-on-brand" : inside ? "bg-cream text-ink" : "rounded-xl text-ink active:bg-fill"
                }`}
              >
                {i + 1}
              </button>
            );
          })}
        </div>
        <p className="pt-sm text-center text-caption text-muted">{start ? "끝나는 날을 눌러 주세요" : "시작하는 날을 눌러 주세요 · 최대 90일"}</p>
      </section>
    </>
  );
}
