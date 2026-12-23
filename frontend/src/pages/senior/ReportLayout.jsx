import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Check, ChevronDown, Droplet } from "lucide-react";

import Button from "../../components/ui/Button.jsx";
import { SENIOR_DRAWER } from "../../components/ui/menus.js";
import Notice from "../../components/ui/Notice.jsx";
import { useReportReadings } from "../../hooks/useReportReadings.js";
import { formatPeriod, PERIODS } from "./reportPeriod.js";

/*
 * 보고서 4개 화면(목표 혈당 시간 · 저혈당 횟수 · 고혈당 횟수 · 평균 혈당)이 같이 쓰는 배치.
 * 종류 고르기(ReportPicker) · 빈 화면(NoReadings)은 하루 혈당 변화 화면도 같이 써요.
 * 위에서부터: 종류 고르기 → 날짜 범위 줄 → 그래프 → 기간 버튼.
 * 상단바 "보고서"와 탭바는 AppLayout이 그려요.
 *
 * compute(readings) → 그래프에 쓸 값. 셀 수 있는 기록이 없으면 null (빈 화면)
 *   ※ 다시 그릴 때마다 계산하지 않도록 파일 맨 위에 만든 함수를 넘겨 주세요.
 * render(stats, days) → 그래프 부분
 */
export const CONNECT_PATH = "/settings/glucose-meter"; // 혈당측정기 연결 화면 (SensorConnectPage)

// 보고서 종류 목록은 전체 메뉴(menus.js)와 같은 것을 써요
const REPORT_TYPES = SENIOR_DRAWER.find((m) => m.to === "/report").children;

export default function ReportLayout({ current, onSignedOut, compute, render }) {
  const navigate = useNavigate();
  const { days, range, loading, readings, error, setDays, retry } = useReportReadings(onSignedOut);

  const stats = useMemo(() => (readings ? compute(readings) : null), [readings, compute]);
  const empty = !loading && !error && stats === null;

  return (
    <main className="flex flex-col gap-xl px-lg pb-2xl">
      <ReportPicker current={current} onPick={(to) => navigate(to)} />

      <p className="rounded-lg bg-brand-soft px-md py-sm text-center text-body font-bold text-brand">
        {formatPeriod(range)}
      </p>

      {loading ? (
        <p className="py-3xl text-center text-body text-muted">혈당 기록을 불러오는 중이에요</p>
      ) : error ? (
        <div className="flex flex-col gap-md">
          <Notice>{error}</Notice>
          <Button variant="secondary" size="md" onClick={retry}>
            다시 시도
          </Button>
        </div>
      ) : empty ? (
        <NoReadings onConnect={() => navigate(CONNECT_PATH)} />
      ) : (
        render(stats, days)
      )}

      <PeriodButtons days={days} disabled={empty} onPick={setDays} />
    </main>
  );
}

/** 맨 아래 7일 · 14일 · 30일 · 60일. 기록이 없으면 모두 회색 비활성 */
function PeriodButtons({ days, disabled, onPick }) {
  return (
    <div role="group" aria-label="기간" className="flex justify-center gap-sm">
      {PERIODS.map((d) => {
        const on = d === days && !disabled;
        return (
          <button
            key={d}
            type="button"
            disabled={disabled}
            aria-pressed={on}
            onClick={() => onPick(d)}
            className={`h-[40px] rounded-full px-lg text-body transition-colors ${
              on
                ? "cursor-pointer bg-brand-soft font-bold text-brand"
                : disabled
                  ? "cursor-default bg-fill font-medium text-muted"
                  : "cursor-pointer bg-fill font-medium text-muted active:bg-line"
            }`}
          >
            {d}일
          </button>
        );
      })}
    </div>
  );
}

/** 위쪽 "목표 혈당 시간 ⌄" — 누르면 보고서 종류 목록이 펼쳐져요 */
export function ReportPicker({ current, onPick }) {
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
            className="absolute inset-x-0 top-full z-20 flex flex-col gap-xs rounded-2xl bg-page p-sm shadow-[0_4px_16px_#0000001f]"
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

/** 기록이 하나도 없을 때 (Figma 그림 5) */
export function NoReadings({ onConnect }) {
  return (
    <section className="flex flex-col items-center gap-md pt-lg text-center">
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
