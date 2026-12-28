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
            className={`flex h-[44px] w-full cursor-pointer snap-center items-center justify-center text-[18px] ${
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

/** 시간 고르기 "12:30" (5분 단위, 원래 값이 어긋나면 그 분도 목록에 넣어요) */
export function TimeSheet({ initial, onClose, onDone }) {
  const [h0, m0] = initial.split(":").map(Number);
  const [hour, setHour] = useState(h0);
  const [minute, setMinute] = useState(m0);
  const minutes = [...new Set([...range(0, 55, 5), m0])].sort((a, b) => a - b);
  return (
    <PickerSheet title="시간" label="시간 고르기" onClose={onClose} onDone={() => onDone(`${pad(hour)}:${pad(minute)}`)}>
      <Wheel>
        <Column label="시" items={range(0, 23)} value={hour} onPick={setHour} format={(v) => `${v}시`} />
        <Column label="분" items={minutes} value={minute} onPick={setMinute} format={(v) => `${pad(v)}분`} />
      </Wheel>
    </PickerSheet>
  );
}

const monthName = (m) =>
  m.slice(0, 4) === String(new Date().getFullYear()) ? `${+m.slice(5)}월` : `${m.slice(0, 4)}년 ${+m.slice(5)}월`;

/** 날짜 고르기. keys: 고를 수 있는 날짜 키 목록 (오래된 것부터) */
export function DateSheet({ title = "날짜", keys, initial, onClose, onDone }) {
  const [picked, setPicked] = useState(keys.includes(initial) ? initial : keys[keys.length - 1]);
  const monthOf = (key) => key.slice(0, 7);
  const months = [...new Set(keys.map(monthOf))];
  const month = monthOf(picked);
  const days = keys.filter((k) => monthOf(k) === month);

  // 다른 달로 옮기면 같은 날짜를, 그 달에 없으면 가장 가까운 날을 골라요
  const pickMonth = (m) => {
    const inMonth = keys.filter((k) => monthOf(k) === m);
    const same = inMonth.find((k) => k.slice(8) === picked.slice(8));
    setPicked(same ?? (m < month ? inMonth[inMonth.length - 1] : inMonth[0]));
  };

  return (
    <PickerSheet title={title} label={`${title} 고르기`} onClose={onClose} onDone={() => onDone(picked)}>
      <Wheel>
        <Column label="월" items={months} value={month} onPick={pickMonth} format={monthName} />
        {/* key: 달이 바뀌면 다시 그려서 고른 날이 가운데 오게 해요 */}
        <Column key={month} label="일" items={days} value={picked} onPick={setPicked} format={(k) => `${+k.slice(8)}일`} />
      </Wheel>
    </PickerSheet>
  );
}
