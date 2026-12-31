import { useEffect, useState } from "react";

const SHOW_MS = 3000;

/** 저장했다고 잠깐 알려 주는 알약 (아래 버튼 바로 위). 3초 뒤에 사라져요 */
export default function Toast({ children }) {
  const [shown, setShown] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setShown(false), SHOW_MS);
    return () => clearTimeout(timer);
  }, []);
  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 bottom-[124px] z-30 mx-auto flex max-w-[448px] justify-center px-2xl">
      {shown && (
        <p className="rounded-full border border-brand bg-brand-soft px-xl py-[10px] text-center text-body font-medium text-brand-dark shadow-[0_4px_12px_#4a2c1733]">
          {children}
        </p>
      )}
    </div>
  );
}
