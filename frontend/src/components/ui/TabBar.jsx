import { useRef, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";

/*
 * Figma: TabBar/사용자 (3:145)
 * 사용자 5칸: 홈 · 보고서 · SOS(가운데 빨간 버튼) · 마이 · 설정
 * 보호자 4칸: SOS 없음
 * SOS: 3초 길게 누르면 바로 전송 (테두리가 차올라요), 짧게 누르면 큰 SOS 버튼 화면으로
 */
const HOLD_MS = 3000;

export default function TabBar({ tabs }) {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 mx-auto flex h-[84px] w-full max-w-[448px] items-start border-t border-line bg-page pt-sm">
      {tabs.map((t) =>
        t.sos ? (
          <SosTab key="sos" />
        ) : (
          <NavLink
            key={t.to}
            to={t.to}
            className={({ isActive }) =>
              `flex h-[64px] flex-1 flex-col items-center justify-center gap-xs text-tab font-medium ${isActive ? "text-brand" : "text-muted"}`
            }
          >
            <t.icon size={24} strokeWidth={2} aria-hidden />
            {t.label}
          </NavLink>
        ),
      )}
    </nav>
  );
}

function SosTab() {
  const navigate = useNavigate();
  const [progress, setProgress] = useState(0);
  const timer = useRef(null);
  const start = useRef(0);

  const begin = (e) => {
    e.preventDefault();
    start.current = performance.now();
    const tick = () => {
      const p = Math.min((performance.now() - start.current) / HOLD_MS, 1);
      setProgress(p);
      if (p >= 1) {
        timer.current = null;
        navigator.vibrate?.(200);
        setProgress(0);
        navigate("/sos", { state: { send: true } }); // SOS 화면이 서버로 보내요
        return;
      }
      timer.current = requestAnimationFrame(tick);
    };
    timer.current = requestAnimationFrame(tick);
  };

  const end = () => {
    if (!timer.current) return;
    cancelAnimationFrame(timer.current);
    timer.current = null;
    const held = performance.now() - start.current;
    setProgress(0);
    if (held < 500) navigate("/sos"); // 짧게 누름 → SOS 버튼 화면
  };

  const deg = Math.round(progress * 360);
  return (
    <div className="relative h-[64px] flex-1">
      <button
        type="button"
        aria-label="SOS, 3초 길게 누르면 보호자에게 알려요"
        onPointerDown={begin}
        onPointerUp={end}
        onPointerLeave={end}
        onPointerCancel={end}
        onContextMenu={(e) => e.preventDefault()}
        className="absolute top-[-30px] left-1/2 flex size-[68px] -translate-x-1/2 touch-none items-center justify-center rounded-full shadow-[0_4px_12px_#db26264d] select-none"
        style={{ background: progress > 0 ? `conic-gradient(#facc15 ${deg}deg, #ffffff ${deg}deg)` : "#ffffff" }}
      >
        <span className="flex size-[60px] items-center justify-center rounded-full bg-sos text-title2 font-bold text-white">
          SOS
        </span>
      </button>
    </div>
  );
}
