import { Check, Plus } from "lucide-react";
import { useState } from "react";
import { useNavigate, useOutletContext } from "react-router-dom";

import BottomSheet, { SheetClose } from "../../components/ui/BottomSheet.jsx";
import { Avatar } from "../../components/ui/list.jsx";
import { useCare } from "../../hooks/useCare.js";
import { alertOf, careStatus } from "./care.js";

/** 상단바 왼쪽 동그라미. 누르면 "누구를 볼까요?"가 열려요. add면 돌보는 분 추가도 보여요 */
export function PersonButton({ add = false }) {
  const { seniors, senior, pick } = useCare();
  const { alerts } = useOutletContext();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  if (!senior) return null;
  const statusOf = (s) => careStatus(s, alertOf(alerts, s, seniors.length));

  return (
    <>
      <button
        type="button"
        aria-label={`지금 ${senior.name}님. 다른 분 보기`}
        onClick={() => setOpen(true)}
        className="cursor-pointer rounded-full"
      >
        <Avatar name={senior.name} status={statusOf(senior).status} size={36} />
      </button>
      {open && (
        <BottomSheet onClose={() => setOpen(false)} label="누구를 볼까요?">
          <h2 className="mb-md text-title1 font-bold text-ink">누구를 볼까요?</h2>
          <div className="flex flex-col gap-[10px]">
            {seniors.map((s) => {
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
                  <Avatar name={s.name} status={status} size={40} active={on} plain={!on} />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className={`text-title2 font-bold ${on ? "text-brand-dark" : "text-ink"}`}>{s.name}님</span>
                    <span className="text-caption text-muted">{text}</span>
                  </span>
                  {on && <Check size={22} className="shrink-0 text-brand" aria-hidden />}
                </button>
              );
            })}
            {add && (
              <button
                type="button"
                onClick={() => navigate("/g/care/people")}
                className="flex min-h-[64px] w-full cursor-pointer items-center gap-md rounded-xl border border-dashed border-line-strong px-lg text-left text-title2 font-medium text-muted active:bg-fill"
              >
                <span className="flex size-[40px] items-center justify-center rounded-full bg-subtle text-ink">
                  <Plus size={22} aria-hidden />
                </span>
                돌보는 분 추가 · 관리
              </button>
            )}
          </div>
          <SheetClose onClick={() => setOpen(false)} />
        </BottomSheet>
      )}
    </>
  );
}
