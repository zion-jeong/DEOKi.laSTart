import { NavLink, useNavigate } from "react-router-dom";

import { useHold } from "../../hooks/useHold.js";
import { CAREGIVER_TABS, SENIOR_TABS } from "./menus.js";

/*
 * 사용자 탭 (Figma: TabBar/쉬운). 글자만 크게, 가운데 빨간 응급 신고 버튼
 * 응급 신고: 3초 길게 누르면 바로 전송 (테두리가 차올라요), 짧게 누르면 큰 버튼 화면으로
 */
export function SeniorTabBar() {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 mx-auto flex h-[100px] w-full max-w-[448px] items-start gap-xs border-t border-line bg-page px-[2px] pt-md">
      {SENIOR_TABS.map((t) =>
        t.sos ? (
          <SosTab key="sos" />
        ) : (
          <NavLink
            key={t.to}
            to={t.to}
            className={({ isActive }) =>
              `flex h-[60px] min-w-0 flex-1 items-center justify-center rounded-xl text-[min(1rem,4.1vw,17px)] font-bold whitespace-nowrap ${
                isActive ? "bg-brand-soft text-brand-dark" : "text-ink"
              }`
            }
          >
            {t.label}
          </NavLink>
        ),
      )}
    </nav>
  );
}

/** 보호자 탭 4칸 */
export function GuardianTabBar() {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 mx-auto flex h-[84px] w-full max-w-[448px] items-start border-t border-line bg-bar pt-sm">
      {CAREGIVER_TABS.map((t) => (
        <NavLink
          key={t.to}
          to={t.to}
          className={({ isActive }) =>
            `flex h-[64px] flex-1 flex-col items-center justify-center gap-xs text-[0.75rem] ${isActive ? "font-bold text-brand-dark" : "font-medium text-muted"}`
          }
        >
          <t.icon size={24} aria-hidden />
          {t.label}
        </NavLink>
      ))}
    </nav>
  );
}

function SosTab() {
  const navigate = useNavigate();
  const { progress, handlers } = useHold(
    () => navigate("/sos", { state: { send: true } }), // 응급 신고 화면이 서버로 보내요
    () => navigate("/sos"),
  );
  const deg = Math.round(progress * 360);

  return (
    <div className="relative h-[60px] w-[84px] shrink-0">
      <button
        type="button"
        aria-label="응급 신고, 3초 길게 누르세요"
        className="absolute top-[-52px] left-0 flex size-[84px] cursor-pointer touch-none items-center justify-center rounded-full shadow-[0_2px_6px_#00000040] select-none"
        style={{
          background:
            progress > 0 ? `conic-gradient(var(--color-sos-ring) ${deg}deg, var(--color-page) ${deg}deg)` : "var(--color-page)",
        }}
        {...handlers}
      >
        <span className="flex size-[76px] items-center justify-center rounded-full bg-sos text-[18px] leading-[24px] font-bold text-white">
          응급
          <br />
          신고
        </span>
      </button>
    </div>
  );
}
