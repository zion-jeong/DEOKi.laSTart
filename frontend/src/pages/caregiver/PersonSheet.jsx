import { Check } from "lucide-react";
import { useState } from "react";
import { createPortal } from "react-dom";
import { useOutletContext } from "react-router-dom";

import BottomSheet, { SheetClose } from "../../components/ui/BottomSheet.jsx";
import { Face, statusDot } from "../../components/ui/list.jsx";
import { StatusChip } from "../../components/ui/Status.jsx";
import { useCare } from "../../hooks/useCare.js";
import { alertOf, byUrgency, careStatus } from "./care.js";

const LAYER = ["bg-person", "bg-person-2", "bg-person-3"];

/** 보고서 상단바 왼쪽. 여러 명이면 동그라미가 3개까지 겹쳐 보이고, 누르면 "누구를 볼까요?"가 열려요 */
export function PersonButton() {
  const { seniors, senior, pick } = useCare();
  const { alerts } = useOutletContext();
  const [open, setOpen] = useState(false);
  if (!senior) return null;
  const statusOf = (s) => careStatus(s, alertOf(alerts, s, seniors.length));
  const stack = [senior, ...seniors.filter((s) => s !== senior)].slice(0, 3);

  return (
    <>
      <button
        type="button"
        aria-label={`지금 ${senior.name}님. 다른 분 보기`}
        onClick={() => setOpen(true)}
        className="relative ml-xs h-[36px] shrink-0 cursor-pointer self-center"
        style={{ width: 36 + 12 * (stack.length - 1) }}
      >
        {stack.map((s, i) => (
          <span
            key={s.link_id}
            aria-hidden
            className={`absolute top-0 flex size-[36px] items-center justify-center rounded-full border-2 border-bar text-body font-bold text-person-text ${LAYER[i]}`}
            style={{ left: 12 * i, zIndex: 3 - i }}
          >
            {i === 0 && s.name.slice(0, 1)}
          </span>
        ))}
        <span
          aria-hidden
          className={`absolute top-[26px] left-[26px] z-[4] size-[12px] rounded-full border-2 border-bar ${statusDot(statusOf(senior).status)}`}
        />
      </button>
      {/* 상단바 안에서 열면 하단 탭이 시트를 가려서 맨 바깥에 그려요 */}
      {open && createPortal(
        <BottomSheet onClose={() => setOpen(false)} label="누구를 볼까요?">
          <h2 className="mb-md text-title1 font-bold text-ink">누구를 볼까요?</h2>
          <div className="flex flex-col gap-[10px]">
            {byUrgency(seniors, alerts).map((s) => {
              const on = s === senior;
              const { status, text } = statusOf(s);
              return (
                <button
                  key={s.link_id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    pick(s.link_id);
                    setOpen(false);
                  }}
                  className={`flex min-h-[64px] w-full cursor-pointer items-center gap-md rounded-xl px-lg py-sm text-left ${on ? "bg-brand-subtle" : "bg-subtle active:bg-fill"}`}
                >
                  <Face name={s.name} status={status} size={44} />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-title2 font-bold text-ink">{s.name}님</span>
                    <span className="text-caption text-muted">{text}</span>
                  </span>
                  <StatusChip status={status} />
                  {on && <Check size={22} className="shrink-0 text-brand-dark" aria-hidden />}
                </button>
              );
            })}
          </div>
          <SheetClose onClick={() => setOpen(false)} />
        </BottomSheet>,
        document.body,
      )}
    </>
  );
}
