import { useEffect, useRef, useState } from "react";
import BottomSheet from "./BottomSheet.jsx";
import Button from "./Button.jsx";

/*
 * Figma: COM_회원가입 4 생년월일 고르기 (연도 170:1805 → 월·일 170:1843)
 * 1단계 연도 [취소][다음] → 2단계 월·일 [이전][확인]
 */
const THIS_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: 100 }, (_, i) => THIS_YEAR - 99 + i);
const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);
const daysIn = (y, m) => new Date(y, m, 0).getDate();

/** 위아래로 스크롤해 고르는 목록 한 줄 (붙인 날 고르기 AttachDatePicker도 같이 써요) */
export function Column({ items, value, onPick, format, label }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current?.querySelector('[aria-selected="true"]');
    el?.scrollIntoView({ block: "center" });
  }, []);
  return (
    <div
      ref={ref}
      role="listbox"
      aria-label={label}
      className="no-scrollbar h-[240px] flex-1 snap-y overflow-y-auto py-[96px]"
    >
      {items.map((it) => {
        const on = it === value;
        return (
          <button
            key={it}
            type="button"
            role="option"
            aria-selected={on}
            onClick={(e) => {
              onPick(it);
              e.currentTarget.scrollIntoView({ block: "center", behavior: "smooth" });
            }}
            className={`flex h-[48px] w-full snap-center items-center justify-center rounded-xl text-body ${
              on ? "bg-brand-subtle font-bold text-brand" : "text-ink-disabled"
            }`}
          >
            {format(it)}
          </button>
        );
      })}
    </div>
  );
}

export default function BirthPicker({ open, initial, onClose, onDone }) {
  const [y0, m0, d0] = (initial || "1950.01.01").split(".").map(Number);
  const [step, setStep] = useState(1);
  const [year, setYear] = useState(y0);
  const [month, setMonth] = useState(m0);
  const [day, setDay] = useState(d0);

  const close = () => {
    setStep(1);
    onClose();
  };
  const maxDay = daysIn(year, month);
  const safeDay = Math.min(day, maxDay);

  return (
    <BottomSheet open={open} onClose={close} label="생년월일 고르기">
      <p className="mb-md text-title2 font-bold text-ink">
        {step === 1 ? "태어난 연도를 골라 주세요" : "태어난 월·일을 골라 주세요"}
      </p>
      {step === 1 ? (
        <div className="flex">
          <Column key="y" label="연도" items={YEARS} value={year} onPick={setYear} format={(v) => `${v}년`} />
        </div>
      ) : (
        <div className="flex gap-md">
          <Column key="m" label="월" items={MONTHS} value={month} onPick={setMonth} format={(v) => `${v}월`} />
          <Column
            key={`d-${maxDay}`}
            label="일"
            items={Array.from({ length: maxDay }, (_, i) => i + 1)}
            value={safeDay}
            onPick={setDay}
            format={(v) => `${v}일`}
          />
        </div>
      )}
      <div className="mt-lg flex gap-md">
        {step === 1 ? (
          <>
            <Button variant="secondary" size="md" onClick={close}>
              취소
            </Button>
            <Button size="md" onClick={() => setStep(2)}>
              다음
            </Button>
          </>
        ) : (
          <>
            <Button variant="secondary" size="md" onClick={() => setStep(1)}>
              이전
            </Button>
            <Button
              size="md"
              onClick={() => {
                onDone(`${year}.${String(month).padStart(2, "0")}.${String(safeDay).padStart(2, "0")}`);
                setStep(1);
              }}
            >
              확인
            </Button>
          </>
        )}
      </div>
    </BottomSheet>
  );
}
