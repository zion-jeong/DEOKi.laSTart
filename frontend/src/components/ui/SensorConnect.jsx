import { Droplet } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

import { Dots } from "./States.jsx";
import { IconButton } from "./TopBar.jsx";

const CONNECT = "/settings/devices/connect";

/** 신호 물결 (Figma: Icon/신호 연결). 혈당측정기 연결을 뜻해요 */
function SignalIcon({ size = 32, strokeWidth = 2 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" aria-hidden>
      <path d="M8.5 11.5c1.1 1.2 1.7 2.8 1.7 4.5s-.6 3.2-1.7 4.5" />
      <path d="M13.4 7.1c2.2 2.4 3.5 5.6 3.5 8.9s-1.3 6.5-3.5 8.9" />
      <path d="M18.4 2.6c3.3 3.7 5.1 8.5 5.1 13.4s-1.8 9.7-5.1 13.4" />
    </svg>
  );
}

/** 상단바 왼쪽 연결 아이콘 (사용자 처음 화면 · 보고서). 보호자 화면에는 없어요. 연결은 사용자만 해요 */
export function SensorButton() {
  const navigate = useNavigate();
  return (
    <IconButton label="혈당측정기 연결하기" onClick={() => navigate(CONNECT)}>
      <SignalIcon />
    </IconButton>
  );
}

/** 점선 카드 "눌러서 혈당측정기 연결하기" */
export function SensorConnectCard() {
  return (
    <Link
      to={CONNECT}
      className="flex min-h-[130px] w-full flex-col items-center justify-center gap-sm rounded-2xl border-2 border-dashed border-line-strong bg-subtle p-lg text-center active:bg-fill"
    >
      <span className="flex size-[52px] items-center justify-center rounded-full bg-brand text-white">
        <SignalIcon size={30} strokeWidth={2.5} />
      </span>
      <span className="text-title1 font-bold text-brand-dark">눌러서 혈당측정기 연결하기</span>
    </Link>
  );
}

/** 물방울 + 제목. 보여줄 혈당이 없을 때 */
export function GlucoseEmpty({ title, desc, dots = false }) {
  return (
    <section className="flex flex-col items-center gap-md py-3xl text-center">
      <span className="flex size-[64px] items-center justify-center rounded-full bg-brand-subtle text-brand-dark">
        <Droplet size={30} aria-hidden />
      </span>
      <p className="text-title2 font-bold text-brand-dark">{title}</p>
      {desc && <p className="text-body whitespace-pre-line text-muted">{desc}</p>}
      {dots && <Dots />}
    </section>
  );
}

/** 측정기는 연결됐지만 첫 혈당이 아직 안 온 동안 (Figma: 측정기 연결 · 대기 중) */
export const SensorWaiting = () => <GlucoseEmpty title="대기 중" desc="측정기에서 혈당이 오면 바로 보여요" dots />;

/** 보호자가 볼 때: 돌보는 분의 측정기가 연결되지 않음 */
export const SensorOff = ({ name }) => (
  <GlucoseEmpty title="혈당측정기가 연결되어 있지 않아요" desc={`${name}님 앱에서 연결하면\n여기에서 혈당을 볼 수 있어요`} />
);
