import { useState } from "react";

import { Column, PickerSheet, range, Wheel } from "./WheelSheet.jsx";

/*
 * 생년월일 고르기: 1단계 연도 [취소][다음] → 2단계 월·일 [이전][확인]
 * 부모가 열려 있을 때만 그려 주세요.
 */
const THIS_YEAR = new Date().getFullYear();
const YEARS = range(THIS_YEAR - 99, THIS_YEAR);
const daysIn = (y, m) => new Date(y, m, 0).getDate();

export default function BirthPicker({ initial = "1950.01.01", onClose, onDone }) {
  const [y0, m0, d0] = initial.split(".").map(Number);
  const [step, setStep] = useState(1);
  const [year, setYear] = useState(y0);
  const [month, setMonth] = useState(m0);
  const [day, setDay] = useState(d0);

  const maxDay = daysIn(year, month);
  const safeDay = Math.min(day, maxDay);

  if (step === 1) {
    return (
      <PickerSheet key="year" title="태어난 연도" confirm="다음" onClose={onClose} onDone={() => setStep(2)}>
        <Wheel>
          <Column label="연도" items={YEARS} value={year} onPick={setYear} format={(v) => `${v}년`} />
        </Wheel>
      </PickerSheet>
    );
  }

  const done = () => onDone(`${year}.${String(month).padStart(2, "0")}.${String(safeDay).padStart(2, "0")}`);
  return (
    <PickerSheet key="day" title="태어난 월 · 일" cancel="이전" onCancel={() => setStep(1)} onClose={onClose} onDone={done}>
      <Wheel>
        <Column label="월" items={range(1, 12)} value={month} onPick={setMonth} format={(v) => `${v}월`} />
        <Column
          key={maxDay}
          label="일"
          items={range(1, maxDay)}
          value={safeDay}
          onPick={setDay}
          format={(v) => `${v}일`}
        />
      </Wheel>
    </PickerSheet>
  );
}
