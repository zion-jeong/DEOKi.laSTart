import { Bell, Share2 } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { IntroArt } from "../../components/ui/Art.jsx";
import Button, { TextButton } from "../../components/ui/Button.jsx";
import { isInstalledApp } from "../../components/ui/InstallBanner.jsx";
import { BottomActions, Content, Screen } from "../../components/ui/Screen.jsx";

// 소개는 처음 한 번만 보여줘요. 개인정보가 아니라서 기기에 저장해도 괜찮아요.
const INTRO_KEY = "deoki_intro_seen";
export const isIntroSeen = () => {
  try {
    return localStorage.getItem(INTRO_KEY) === "1";
  } catch {
    return false; // 저장이 막힌 브라우저
  }
};
const markIntroSeen = () => {
  try {
    localStorage.setItem(INTRO_KEY, "1");
  } catch {
    // 저장이 막힌 브라우저에서는 다음에도 소개가 나와요
  }
};

/* Figma: COM_DEOKi 소개 1/4 ~ 4/4 (647:1676 …), 앱을 처음 열 때 한 번만 */
const SLIDES = [
  { title: "집 안을 함께 지켜요", desc: "응급 상황이면 119에 신고하고\n보호자에게 바로 알림" },
  { title: "혈당을 함께 챙겨요", desc: "매일 혈당을 모아\n보고서로 보여 줘요" },
  { title: "일정을 기록하고 알려 줘요", desc: "약 · 측정 시간에\n덕이 목소리와 앱으로 알림" },
  { title: "119로 신고해 줘요", desc: "응급 119 버튼을 3초 누르면\n119 연결" },
];

export default function IntroPage() {
  const [index, setIndex] = useState(0);
  const navigate = useNavigate();
  const slide = SLIDES[index];

  // 소개를 넘기면 홈 화면에 추가 → 알림 허용 → 시작 화면
  const [step, setStep] = useState("intro");
  const finish = () => {
    markIntroSeen();
    navigate("/start", { replace: true });
  };
  const afterIntro = () => (isInstalledApp() ? afterInstall() : setStep("install"));
  const afterInstall = () =>
    "Notification" in window && Notification.permission === "default" ? setStep("alerts") : finish();

  if (step === "install") return <InstallStep onNext={afterInstall} />;
  if (step === "alerts") return <AlertStep onNext={finish} />;

  const last = index === SLIDES.length - 1;
  return (
    <Screen>
      <div className="flex h-[56px] items-center justify-between px-lg">
        <p className="px-sm text-body font-bold text-brand-dark">DEOKi가 처음이신가요?</p>
        {!last && <TextButton onClick={afterIntro}>건너뛰기</TextButton>}
      </div>
      <Content className="items-center justify-center text-center">
        <IntroArt index={index} />
        <h2 className="mt-xl text-title1 font-bold text-ink">{slide.title}</h2>
        <p className="text-body whitespace-pre-line text-muted">{slide.desc}</p>
        <div className="mt-2xl flex gap-sm" role="img" aria-label={`${SLIDES.length}장 중 ${index + 1}장`}>
          {SLIDES.map((s, i) => (
            <span key={s.title} className={`h-[8px] rounded-full ${i === index ? "w-[24px] bg-brand" : "w-[8px] bg-line"}`} />
          ))}
        </div>
      </Content>
      <BottomActions>
        <Button onClick={() => (last ? afterIntro() : setIndex(index + 1))}>{last ? "시작하기" : "다음"}</Button>
      </BottomActions>
    </Screen>
  );
}

function Guide({ icon: Icon, title, desc, items }) {
  return (
    <Content className="items-center justify-center text-center">
      <span className="flex size-[80px] items-center justify-center rounded-full bg-brand-soft text-ink">
        <Icon size={36} strokeWidth={1.75} aria-hidden />
      </span>
      <h1 className="text-title1 font-bold whitespace-pre-line text-ink">{title}</h1>
      <p className="text-body text-muted">{desc}</p>
      <dl className="mt-sm flex w-full flex-col gap-md rounded-2xl bg-subtle p-lg text-left">
        {items.map(([name, text]) => (
          <div key={name} className="flex flex-col gap-xs">
            <dt className="text-body font-bold text-ink">{name}</dt>
            <dd className="text-body text-muted">{text}</dd>
          </div>
        ))}
      </dl>
    </Content>
  );
}

/* Figma: 홈 화면에 추가 (647:1897) */
function InstallStep({ onNext }) {
  const share = () => navigator.share({ title: "DEOKi", url: window.location.origin }).catch(() => {});
  return (
    <Screen>
      <Guide
        icon={Share2}
        title={"홈 화면에 DEOKi를\n추가해 주세요"}
        desc="위급 알림을 받으려면 꼭 필요해요"
        items={[
          ["아이폰(iOS)", "아래 공유 버튼 → ‘홈 화면에 추가’"],
          ["갤럭시(Android)", "‘홈 화면에 추가’ 또는 ‘앱 설치’"],
        ]}
      />
      <BottomActions>
        {navigator.share && (
          <Button variant="secondary" onClick={share}>
            공유하기
          </Button>
        )}
        <Button onClick={onNext}>다음</Button>
      </BottomActions>
    </Screen>
  );
}

/* Figma: 알림 허용 (647:1922) */
function AlertStep({ onNext }) {
  const allow = async () => {
    await Notification.requestPermission().catch(() => {});
    onNext();
  };
  return (
    <Screen>
      <Guide
        icon={Bell}
        title="알림을 허용해 주세요"
        desc="다음 창에서 ‘허용’을 눌러 주세요"
        items={[
          ["넘어졌을 때", "넘어지면 바로 알림"],
          ["혈당이 위험할 때", "혈당이 위험하면 바로 알림"],
          ["보호자에게도", "보호자 폰에도 같은 알림"],
        ]}
      />
      <BottomActions>
        <Button onClick={allow}>알림 허용하기</Button>
        <TextButton onClick={onNext}>나중에 할게요</TextButton>
      </BottomActions>
    </Screen>
  );
}
