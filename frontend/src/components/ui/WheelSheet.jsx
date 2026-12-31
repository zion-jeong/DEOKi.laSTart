import { useEffect, useRef, useState } from "react";

import BottomSheet from "./BottomSheet.jsx";
import Button from "./Button.jsx";
import Notice from "./Notice.jsx";

const ITEM = 44; // 한 칸 높이(px)

/**
 * 위아래로 굴려 고르는 목록 한 줄. 가운데 회색 띠에 온 값이 골라져요.
 * key를 바꾸면 고른 값이 다시 가운데로 와요.
 */
export function Column({ items, value, onPick, format = String, label }) {
  const ref = useRef(null);
  const timer = useRef(0);
  const index = items.indexOf(value);

  useEffect(() => {
    ref.current.scrollTop = Math.max(0, items.indexOf(value)) * ITEM;
    return () => clearTimeout(timer.current);
    // 처음 한 번만 맞춰요. 그 뒤에는 손으로 굴린 자리를 따라가요
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const settle = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      if (!ref.current) return;
      const i = Math.min(items.length - 1, Math.max(0, Math.round(ref.current.scrollTop / ITEM)));
      if (items[i] !== value) onPick(items[i]);
    }, 80);
  };

  const move = (i) => ref.current.scrollTo({ top: i * ITEM, behavior: "smooth" });
  const onKeyDown = (e) => {
    const step = { ArrowUp: -1, ArrowDown: 1 }[e.key];
    if (!step) return;
    e.preventDefault();
    move(Math.min(items.length - 1, Math.max(0, index + step)));
  };

  return (
    <div
      ref={ref}
      role="listbox"
      aria-label={label}
      tabIndex={0}
      onScroll={settle}
      onKeyDown={onKeyDown}
      className="no-scrollbar relative h-[220px] flex-1 snap-y snap-mandatory overflow-y-auto py-[88px] outline-none"
    >
      {items.map((it, i) => {
        const far = Math.abs(i - index);
        return (
          <button
            key={it}
            type="button"
            role="option"
            tabIndex={-1}
            aria-selected={i === index}
            onClick={() => move(i)}
            className={`flex h-[44px] w-full cursor-pointer snap-center items-center justify-center text-title2 ${
              far === 0 ? "font-bold text-brand-dark" : far === 1 ? "text-muted" : "text-ink-disabled"
            }`}
          >
            {format(it)}
          </button>
        );
      })}
    </div>
  );
}

/** Column을 나란히 놓는 틀 (가운데 회색 띠) */
export function Wheel({ children }) {
  return (
    <div className="relative flex gap-md">
      <span className="absolute inset-x-0 top-[88px] h-[44px] rounded-xl bg-fill" aria-hidden />
      {children}
    </div>
  );
}

/** 제목 + 고르기 + [취소][확인]. onDone이 오류를 던지면 창 안에 문구를 보여줘요 */
export function PickerSheet({ title, label = title, children, onClose, onDone, cancel = "취소", confirm = "확인", onCancel }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const done = async () => {
    setBusy(true);
    setError("");
    try {
      await onDone();
      setBusy(false);
    } catch (failure) {
      setError(failure.message);
      setBusy(false);
    }
  };
  return (
    <BottomSheet onClose={busy ? undefined : onClose} label={label}>
      {title && <p className="mb-md text-center text-title2 font-bold text-brand-dark">{title}</p>}
      {children}
      {error && (
        <div className="mt-md">
          <Notice>{error}</Notice>
        </div>
      )}
      <div className="mt-lg flex gap-md">
        <Button variant="secondary" disabled={busy} onClick={onCancel ?? onClose}>
          {cancel}
        </Button>
        <Button disabled={busy} onClick={done}>
          {confirm}
        </Button>
      </div>
    </BottomSheet>
  );
}

/** 값 하나 고르기 (키 · 몸무게 · 나이). 부모가 열려 있을 때만 그려 주세요 */
export function ValueSheet({ label, items, initial, format, onClose, onDone }) {
  const [value, setValue] = useState(initial);
  return (
    <PickerSheet label={`${label} 고르기`} onClose={onClose} onDone={() => onDone(value)}>
      <Wheel>
        <Column label={label} items={items} value={value} onPick={setValue} format={format} />
      </Wheel>
    </PickerSheet>
  );
}

export const range = (from, to, step = 1) =>
  Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);

const pad = (n) => String(n).padStart(2, "0");

/** 시간 고르기 "12:30": 시 [다음] → 분 [이전][확인]. 분은 5분 단위이고, 원래 값이 어긋나면 그 분도 목록에 넣어요 */
export function TimeSheet({ initial, onClose, onDone }) {
  const [h0, m0] = initial.split(":").map(Number);
  const [step, setStep] = useState("hour");
  const [hour, setHour] = useState(h0);
  const [minute, setMinute] = useState(m0);
  const minutes = [...new Set([...range(0, 55, 5), m0])].sort((a, b) => a - b);

  if (step === "hour") {
    return (
      <PickerSheet key="hour" title="몇 시" label="시 고르기" confirm="다음" onClose={onClose} onDone={() => setStep("minute")}>
        <Wheel>
          <Column label="시" items={range(0, 23)} value={hour} onPick={setHour} format={(v) => `${v}시`} />
        </Wheel>
      </PickerSheet>
    );
  }
  return (
    <PickerSheet
      key="minute"
      title={`${hour}시 몇 분`}
      label="분 고르기"
      cancel="이전"
      onCancel={() => setStep("hour")}
      onClose={onClose}
      onDone={() => onDone(`${pad(hour)}:${pad(minute)}`)}
    >
      <Wheel>
        <Column label="분" items={minutes} value={minute} onPick={setMinute} format={(v) => `${pad(v)}분`} />
      </Wheel>
    </PickerSheet>
  );
}

const yearOf = (key) => key.slice(0, 4);
const monthOf = (key) => key.slice(0, 7);

/**
 * 날짜 고르기: 연도 [다음] → 월 · 일 [이전][확인]. 고를 수 있는 연도가 하나뿐이면 바로 월 · 일부터예요.
 * keys: 고를 수 있는 날짜 키 목록 (오래된 것부터)
 */
export function DateSheet({ title = "날짜", keys, initial, onClose, onDone }) {
  const [picked, setPicked] = useState(keys.includes(initial) ? initial : keys[keys.length - 1]);
  const years = [...new Set(keys.map(yearOf))];
  const [step, setStep] = useState(years.length > 1 ? "year" : "day");
  const year = yearOf(picked);
  const month = monthOf(picked);
  const months = [...new Set(keys.filter((k) => yearOf(k) === year).map(monthOf))];
  const days = keys.filter((k) => monthOf(k) === month);

  // 연도나 달을 옮기면 같은 월 · 일을, 고를 수 없는 날이면 그 안에서 가장 가까운 날을 골라요
  const moveTo = (part, wanted) => {
    const inside = keys.filter((k) => k.startsWith(part));
    setPicked(inside.find((k) => k >= wanted) ?? inside[inside.length - 1]);
  };

  if (step === "year") {
    return (
      <PickerSheet key="year" title={`${title} · 연도`} confirm="다음" onClose={onClose} onDone={() => setStep("day")}>
        <Wheel>
          <Column
            label="연도"
            items={years}
            value={year}
            onPick={(y) => moveTo(y, `${y}${picked.slice(4)}`)}
            format={(y) => `${y}년`}
          />
        </Wheel>
      </PickerSheet>
    );
  }
  return (
    <PickerSheet
      key="day"
      title={years.length > 1 ? `${year}년 · 월 / 일` : title}
      label={`${title} 고르기`}
      cancel={years.length > 1 ? "이전" : "취소"}
      onCancel={years.length > 1 ? () => setStep("year") : onClose}
      onClose={onClose}
      onDone={() => onDone(picked)}
    >
      <Wheel>
        <Column
          label="월"
          items={months}
          value={month}
          onPick={(m) => moveTo(m, `${m}${picked.slice(7)}`)}
          format={(m) => `${+m.slice(5)}월`}
        />
        {/* key: 달이 바뀌면 다시 그려서 고른 날이 가운데 오게 해요 */}
        <Column key={month} label="일" items={days} value={picked} onPick={setPicked} format={(k) => `${+k.slice(8)}일`} />
      </Wheel>
    </PickerSheet>
  );
}

/**
 * 생년월일 고르기: 태어난 해 [다음] → 월 · 일 [이전][확인]. initial · onDone은 "1948-03-15" 모양
 */
export function BirthSheet({ initial = "1950-01-01", onClose, onDone }) {
  const [step, setStep] = useState("year");
  const [[year, month, day], setDate] = useState(() => initial.split("-").map(Number));
  const lastDay = (y, m) => new Date(y, m, 0).getDate();
  const set = (y, m, d) => setDate([y, m, Math.min(d, lastDay(y, m))]);
  const thisYear = new Date().getFullYear();

  if (step === "year") {
    return (
      <PickerSheet key="year" title="태어난 해" confirm="다음" onClose={onClose} onDone={() => setStep("day")}>
        <Wheel>
          <Column label="태어난 해" items={range(thisYear - 110, thisYear - 14)} value={year} onPick={(y) => set(y, month, day)} format={(y) => `${y}년`} />
        </Wheel>
      </PickerSheet>
    );
  }
  return (
    <PickerSheet
      key="day"
      title={`${year}년`}
      label="태어난 월 · 일 고르기"
      cancel="이전"
      onCancel={() => setStep("year")}
      onClose={onClose}
      onDone={() => onDone(`${year}-${pad(month)}-${pad(day)}`)}
    >
      <Wheel>
        <Column label="월" items={range(1, 12)} value={month} onPick={(m) => set(year, m, day)} format={(m) => `${m}월`} />
        <Column key={month} label="일" items={range(1, lastDay(year, month))} value={day} onPick={(d) => set(year, month, d)} format={(d) => `${d}일`} />
      </Wheel>
    </PickerSheet>
  );
}

const HOURS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

/** 사용자용 시간 고르기 (굴리지 않고 눌러요): 오전 · 오후 [다음] → 시 · 분(10분 단위) [취소][확인]. initial · onDone은 "12:30" 모양 */
export function EasyTimeSheet({ initial, onClose, onDone }) {
  const [h0, m0] = initial.split(":").map(Number);
  const [step, setStep] = useState("half");
  const [half, setHalf] = useState(h0 < 12 ? "오전" : "오후");
  const [hour, setHour] = useState(h0 % 12 || 12);
  const [minute, setMinute] = useState(m0);
  // 원래 시간이 10분 단위가 아니면 그 분도 고를 수 있게 넣어요
  const minutes = [...new Set([...range(0, 50, 10), m0])].sort((a, b) => a - b);
  const cell = (on) =>
    `min-h-[52px] cursor-pointer rounded-xl text-option ${
      on ? "border-2 border-brand bg-brand-soft font-bold text-brand-dark" : "border border-card-line bg-page font-medium text-ink active:bg-fill"
    }`;

  if (step === "half") {
    return (
      <BottomSheet onClose={onClose} label="오전 · 오후 고르기">
        <div role="group" aria-label="오전 · 오후" className="grid grid-cols-2 gap-sm">
          {["오전", "오후"].map((v) => (
            <button key={v} type="button" aria-pressed={half === v} onClick={() => setHalf(v)} className={cell(half === v)}>
              {v}
            </button>
          ))}
        </div>
        <Button className="mt-xl" onClick={() => setStep("time")}>
          다음
        </Button>
      </BottomSheet>
    );
  }
  return (
    <BottomSheet onClose={onClose} label="시 · 분 고르기">
      <button
        type="button"
        aria-label={`${half}, 바꾸기`}
        onClick={() => setStep("half")}
        className="min-h-[40px] cursor-pointer rounded-full border border-brand bg-brand-soft px-lg text-option font-bold text-brand-dark"
      >
        {half}
      </button>
      <p className="pt-md pb-sm text-body font-medium text-muted">시</p>
      <div role="group" aria-label="시" className="grid grid-cols-4 gap-sm">
        {HOURS.map((h) => (
          <button key={h} type="button" aria-pressed={hour === h} onClick={() => setHour(h)} className={cell(hour === h)}>
            {h}시
          </button>
        ))}
      </div>
      <p className="pt-md pb-sm text-body font-medium text-muted">분</p>
      <div role="group" aria-label="분" className="grid grid-cols-3 gap-sm">
        {minutes.map((m) => (
          <button key={m} type="button" aria-pressed={minute === m} onClick={() => setMinute(m)} className={cell(minute === m)}>
            {m === 0 ? "정각" : `${m}분`}
          </button>
        ))}
      </div>
      <div className="mt-xl flex gap-md">
        <Button variant="secondary" onClick={onClose}>
          취소
        </Button>
        <Button onClick={() => onDone(`${pad((hour % 12) + (half === "오후" ? 12 : 0))}:${pad(minute)}`)}>확인</Button>
      </div>
    </BottomSheet>
  );
}
