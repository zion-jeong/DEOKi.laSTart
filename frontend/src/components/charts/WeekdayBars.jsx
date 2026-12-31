import { WEEKDAYS } from "../../pages/caregiver/careReport.js";
import { useSubject } from "../../hooks/useCare.js";
import { StatusMark } from "../ui/Status.jsx";

const BAR = { ok: "bg-tone-ok", warn: "bg-tone-warn", danger: "bg-tone-danger" };

/*
 * 월~일 막대 7개 (Figma A′ 보고서). 막대 위에 상태 모양과 값을 같이 써요. 글자는 사용자 14 · 보호자 11~12px로 고정해요.
 * values 요일별 값. null이면 "–", 0이면 납작한 회색 / statusOf(value, 몇 번째) 막대 색 / text(value) 막대 위 글
 */
export default function WeekdayBars({ values, max, statusOf, text = (v) => v, height, label }) {
  const { guardian } = useSubject();
  const small = guardian ? "text-[11px] leading-[14px]" : "text-[14px] leading-[18px]";
  const head = guardian ? 36 : 44; // 막대 위 모양과 값이 차지하는 높이
  return (
    <div role="img" aria-label={label} className="flex justify-between">
      {values.map((value, i) => {
        const status = value ? statusOf(value, i) : null;
        return (
          <span key={WEEKDAYS[i]} className="flex w-[36px] flex-col items-center gap-xs" aria-hidden>
            <span className="flex flex-col items-center justify-end gap-xs" style={{ height }}>
              {status && <StatusMark status={status} />}
              {(status || value === null) && (
                <span className={`${small} font-medium whitespace-nowrap text-muted`}>{value === null ? "–" : text(value)}</span>
              )}
              <span
                className={`w-[22px] shrink-0 rounded-[4px] ${status ? BAR[status] : "bg-line"}`}
                style={{ height: status ? Math.max(4, (Math.min(value, max) / max) * (height - head)) : 3 }}
              />
            </span>
            <span className={`${guardian ? "text-[12px] leading-[16px]" : small} font-medium text-muted`}>{WEEKDAYS[i]}</span>
          </span>
        );
      })}
    </div>
  );
}
