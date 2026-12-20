import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Button, { TextButton } from "../../components/ui/Button.jsx";
import { BottomActions, Content, Screen } from "../../components/ui/Screen.jsx";

// 소개는 처음 한 번만 보여줘요. 개인정보가 아니라서 기기에 저장해도 괜찮아요.
const INTRO_KEY = "deoki_intro_seen";
export const isIntroSeen = () => localStorage.getItem(INTRO_KEY) === "1";
const markIntroSeen = () => localStorage.setItem(INTRO_KEY, "1");

/* Figma: COM_DEOKI 소개 1/4 ~ 4/4 (259:6483 …) — 앱을 처음 열 때 한 번만 */
const SLIDES = [
  { icon: "🤖", title: "집 안을 함께 지켜요", desc: "DEOKI가 집 안을 다니며\n넘어지거나 쓰러진 모습을 알아채요" },
  { icon: "🩸", title: "혈당을 함께 챙겨요", desc: "혈당측정기와 연결해서\n혈당이 범위를 벗어나면 바로 알려드려요" },
  {
    icon: "💊",
    title: "약 먹을 시간을 알려드려요",
    desc: "정해진 시간에 약과 혈당 측정을\nDEOKI가 목소리로 알려드려요",
  },
  { icon: "🆘", title: "위급할 땐 보호자에게 바로", desc: "SOS 버튼을 3초 누르면\n보호자에게 바로 알림이 가요" },
];

export default function Intro() {
  const [i, setI] = useState(0);
  const navigate = useNavigate();
  const finish = () => {
    markIntroSeen();
    navigate("/start", { replace: true });
  };
  const last = i === SLIDES.length - 1;
  const s = SLIDES[i];

  return (
    <Screen>
      <div className="flex h-[56px] items-center justify-between px-2xl">
        <p className="text-caption font-bold text-brand">DEOKI가 처음이신가요?</p>
        {!last && <TextButton onClick={finish}>건너뛰기</TextButton>}
      </div>
      <Content className="items-center justify-center text-center">
        <div
          className="flex size-[128px] items-center justify-center rounded-full bg-brand-soft text-[56px]"
          aria-hidden
        >
          {s.icon}
        </div>
        <h2 className="mt-2xl text-title1 font-bold text-ink">{s.title}</h2>
        <p className="whitespace-pre-line text-body text-muted">{s.desc}</p>
        <div className="mt-lg flex gap-xs" aria-label={`${i + 1} / ${SLIDES.length}`}>
          {SLIDES.map((_, k) => (
            <span
              key={k}
              className={`h-[6px] rounded-full ${k === i ? "w-[20px] bg-brand" : "w-[6px] bg-line-strong"}`}
            />
          ))}
        </div>
      </Content>
      <BottomActions>
        <Button onClick={() => (last ? finish() : setI(i + 1))}>{last ? "시작하기" : "다음"}</Button>
      </BottomActions>
    </Screen>
  );
}
