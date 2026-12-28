import { useEffect, useRef, useState } from "react";

export const HOLD_MS = 3000;

/**
 * 3초 꾹 누르기 (응급 신고).
 * progress: 0~1, handlers: 버튼에 그대로 펼쳐 넣어요.
 * onHold: 3초를 다 채웠을 때, onTap: 짧게 눌렀을 때
 */
export function useHold(onHold, onTap) {
  const [progress, setProgress] = useState(0);
  const frame = useRef(0);
  const started = useRef(0);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const begin = () => {
    if (started.current) return;
    started.current = performance.now();
    const tick = () => {
      const p = Math.min((performance.now() - started.current) / HOLD_MS, 1);
      setProgress(p);
      if (p < 1) {
        frame.current = requestAnimationFrame(tick);
        return;
      }
      started.current = 0;
      setProgress(0);
      navigator.vibrate?.(200);
      onHold();
    };
    frame.current = requestAnimationFrame(tick);
  };

  const stop = (tapped) => {
    if (!started.current) return;
    const held = performance.now() - started.current;
    cancelAnimationFrame(frame.current);
    started.current = 0;
    setProgress(0);
    if (tapped && held < 500) onTap?.();
  };

  const isKey = (e) => e.key === "Enter" || e.key === " ";
  return {
    progress,
    handlers: {
      onPointerDown: begin,
      onPointerUp: () => stop(true),
      onPointerLeave: () => stop(false),
      onPointerCancel: () => stop(false),
      onKeyDown: (e) => {
        if (!isKey(e)) return;
        e.preventDefault();
        begin();
      },
      onKeyUp: (e) => isKey(e) && stop(true),
      onContextMenu: (e) => e.preventDefault(),
    },
  };
}
