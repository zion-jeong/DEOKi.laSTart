import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Check, ChevronDown, Droplet } from "lucide-react";

import { fetchReadingsBetween } from "../../api/glucose.js";
import Button from "../../components/ui/Button.jsx";
import { SENIOR_DRAWER } from "../../components/ui/menus.js";
import Notice from "../../components/ui/Notice.jsx";
import { formatMinutes, RANGES, timeInRange } from "./timeInRange.js";

/*
 * 보고서 · 목표 혈당 시간 (Figma: 보고서_목표혈당시간 / 종류고르기 / 기록없음)
 * 상단바 "보고서"와 탭바는 AppLayout이 그려요.
 */
const PERIODS = [7, 14, 30, 60];
const DAY_MS = 24 * 60 * 60 * 1000;
const CONNECT_PATH = "/settings/glucose-meter"; // 혈당측정기 연동 화면 (아직 준비 중)

// 보고서 종류 목록은 전체 메뉴(menus.js)와 같은 것을 써요
const REPORT_TYPES = SENIOR_DRAWER.find((m) => m.to === "/report").children;

// 막대 색 (index.css 토큰)
const BAR_COLOR = {
  veryHigh: "bg-glucose-very-high",
  high: "bg-glucose-high",
  target: "bg-ok",
  low: "bg-glucose-low",
  veryLow: "bg-sos",
};

export default function ReportTargetPage({ onSignedOut }) {
  const navigate = useNavigate();
  const [days, setDays] = useState(7);
  const [attempt, setAttempt] = useState(0);
  // 받아 온 기록은 화면 메모리에만 둬요 (브라우저에 저장하지 않음)
  const [result, setResult] = useState({ key: "", readings: null, error: "" });

  const key = `${days}-${attempt}`;
  const loading = result.key !== key;

  useEffect(() => {
    let alive = true; // 기간을 빨리 바꾸면 늦게 온 예전 결과는 버려요
    const end = new Date();
    const start = new Date(end.getTime() - days * DAY_MS);
    fetchReadingsBetween(start, end).then(
      (readings) => alive && setResult({ key, readings, error: "" }),
      (error) => {
        if (!alive) return;
        if (error.status === 401) onSignedOut?.();
        else setResult({ key, readings: null, error: error.message });
      },
    );
    return () => {
      alive = false;
    };
  }, [key, days, onSignedOut]);

  const stats = useMemo(() => (result.readings ? timeInRange(result.readings) : null), [result.readings]);
  const empty = !loading && !result.error && stats === null;

  return (
    <main className="flex flex-col gap-xl px-lg pb-2xl">
      <ReportPicker current="/report/target" onPick={(to) => navigate(to)} />

      <div role="group" aria-label="기간" className="flex gap-sm">
        {PERIODS.map((d) => {
          // 기록 없음 화면에서는 고른 표시를 하지 않아요 (Figma 그림 3)
          const on = d === days && !empty;
          return (
            <button
              key={d}
              type="button"
              aria-pressed={d === days}
              onClick={() => setDays(d)}
              className={`h-[40px] cursor-pointer rounded-full px-lg text-body transition-colors ${
                on ? "bg-brand-soft font-bold text-brand" : "bg-fill font-medium text-muted active:bg-line"
              }`}
            >
              {d}일
            </button>
          );
        })}
      </div>

      {loading ? (
        <p className="py-3xl text-center text-body text-muted">혈당 기록을 불러오는 중이에요</p>
      ) : result.error ? (
        <div className="flex flex-col gap-md">
          <Notice>{result.error}</Notice>
          <Button variant="secondary" size="md" onClick={() => setAttempt((a) => a + 1)}>
            다시 시도
          </Button>
        </div>
      ) : empty ? (
        <NoReadings onConnect={() => navigate(CONNECT_PATH)} />
      ) : (
        <Result stats={stats} days={days} />
      )}
    </main>
  );
}

/** 위쪽 "목표 혈당 시간 ⌄" — 누르면 보고서 종류 목록이 펼쳐져요 */
function ReportPicker({ current, onPick }) {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const label = REPORT_TYPES.find((t) => t.to === current)?.label;

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full cursor-pointer items-center justify-center gap-sm py-xl text-title2 font-bold text-ink"
      >
        {label}
        <ChevronDown size={24} aria-hidden className={`transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <>
          {/* 목록 바깥을 누르면 닫혀요 */}
          <button
            type="button"
            aria-label="보고서 종류 닫기"
            tabIndex={-1}
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-10 cursor-default"
          />
          <ul
            role="listbox"
            aria-label="보고서 종류"
            className="absolute inset-x-0 top-full z-10 flex flex-col gap-xs rounded-2xl bg-page p-sm shadow-[0_4px_16px_#0000001f]"
          >
            {REPORT_TYPES.map((t) => {
              const on = t.to === pathname;
              return (
                <li key={t.to} role="option" aria-selected={on}>
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      if (!on) onPick(t.to);
                    }}
                    className={`relative w-full cursor-pointer rounded-xl py-md text-center text-body ${
                      on ? "bg-brand-soft font-bold text-brand" : "font-medium text-ink active:bg-fill"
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
    </div>
  );
}

/** 큰 숫자 + 막대 5줄 */
function Result({ stats, days }) {
  const target = stats.percents.target;
  return (
    <section aria-label={`최근 ${days}일 목표 혈당 시간`} className="flex flex-col gap-lg">
      <p className="flex items-baseline gap-sm">
        <span className="text-[44px] leading-[52px] font-bold text-ink">{target}%</span>
        <span className="text-caption font-medium text-muted">하루 약 {formatMinutes(stats.targetMinutesPerDay)}</span>
      </p>

      <ul className="flex flex-col gap-[40px]">
        {RANGES.map((r) => {
          const pct = stats.percents[r.key];
          return (
            <li key={r.key} className="grid grid-cols-[88px_1fr_56px] items-center gap-x-md">
              <span className="flex flex-col">
                <span className="text-caption font-medium text-ink">{r.label}</span>
                <span className="text-caption text-muted">{r.range}</span>
              </span>
              <span className="h-[24px]" aria-hidden>
                {pct > 0 && (
                  <span
                    className={`block h-full min-w-[4px] rounded-r-sm ${BAR_COLOR[r.key]}`}
                    style={{ width: `${pct}%` }}
                  />
                )}
              </span>
              <span className="text-right text-caption font-bold text-ink">{pct}%</span>
            </li>
          );
        })}
      </ul>

      {/* 아래 눈금 0% · 50% · 100% (막대 칸에 맞춤) */}
      <div className="grid grid-cols-[88px_1fr_56px] gap-x-md" aria-hidden>
        <span />
        <span className="relative h-[18px] text-caption text-muted">
          <span className="absolute left-0">0%</span>
          <span className="absolute left-1/2 -translate-x-1/2">50%</span>
          <span className="absolute left-full -translate-x-1/2">100%</span>
        </span>
      </div>
    </section>
  );
}

/** 기록이 하나도 없을 때 (Figma 그림 3) */
function NoReadings({ onConnect }) {
  return (
    <section className="flex flex-col items-center gap-md pt-3xl text-center">
      <span className="flex size-[64px] items-center justify-center rounded-full bg-fill text-ink">
        <Droplet size={28} aria-hidden />
      </span>
      <p className="text-title2 font-bold text-ink">혈당측정기를 연결해 주세요</p>
      <Button className="max-w-[260px]" onClick={onConnect}>
        혈당측정기 연동하기
      </Button>
    </section>
  );
}
