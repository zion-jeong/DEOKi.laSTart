import { useState } from "react";

import { Column } from "./BirthPicker.jsx";
import BottomSheet from "./BottomSheet.jsx";
import Button from "./Button.jsx";
import Notice from "./Notice.jsx";

/*
 * Figma: 혈당측정기 사용량 · 붙인 날 고르기
 * 아래에서 올라오는 창에서 월 · 일을 스크롤로 골라요. [취소] [확인]
 * keys: 고를 수 있는 날짜 키 목록 (오래된 것부터). 이 밖의 날은 목록에 나오지 않아요.
 * onDone(key): 저장 함수. 실패하면 오류를 던지면 창 안에 문구를 보여줘요.
 * 열 때마다 처음 값으로 돌아가도록, 부모가 열려 있을 때만 그려 주세요.
 */
const monthOf = (key) => key.slice(0, 7); // "2026-12"

export default function AttachDatePicker({ keys, initial, onClose, onDone }) {
  const [picked, setPicked] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const months = [...new Set(keys.map(monthOf))];
  const month = monthOf(picked);
  const days = keys.filter((k) => monthOf(k) === month);

  // 다른 달로 옮기면 같은 날짜를, 그 달에 없으면 가장 가까운 날을 골라요
  const pickMonth = (m) => {
    const inMonth = keys.filter((k) => monthOf(k) === m);
    const same = inMonth.find((k) => k.slice(8) === picked.slice(8));
    setPicked(same ?? (m < month ? inMonth[inMonth.length - 1] : inMonth[0]));
  };

  const confirm = async () => {
    setSaving(true);
    setError("");
    try {
      await onDone(picked);
    } catch (e) {
      setError(e.message);
      setSaving(false);
    }
  };

  return (
    <BottomSheet open onClose={saving ? undefined : onClose} label="붙인 날 고르기">
      <p className="mb-md text-center text-title2 font-bold text-brand">붙인 날</p>
      <div className="flex gap-md">
        <Column label="월" items={months} value={month} onPick={pickMonth} format={(m) => `${+m.slice(5)}월`} />
        {/* key: 달이 바뀌면 다시 그려서 고른 날이 가운데 오게 해요 */}
        <Column key={month} label="일" items={days} value={picked} onPick={setPicked} format={(k) => `${+k.slice(8)}일`} />
      </div>
      {error && (
        <div className="mt-md">
          <Notice>{error}</Notice>
        </div>
      )}
      <div className="mt-lg flex gap-md">
        <Button variant="secondary" size="md" disabled={saving} onClick={onClose}>
          취소
        </Button>
        <Button size="md" disabled={saving} onClick={confirm}>
          {saving ? "저장하는 중" : "확인"}
        </Button>
      </div>
    </BottomSheet>
  );
}
