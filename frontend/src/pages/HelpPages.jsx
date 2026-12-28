import { Bell, ChartNoAxesColumn, Droplet, Nfc, Pencil, Siren, User, Volume2 } from "lucide-react";
import { useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";

import { DeokiFace } from "../components/ui/Art.jsx";
import Button from "../components/ui/Button.jsx";
import { CardRow, statusDot } from "../components/ui/list.jsx";
import { ButtonPair, Page } from "../components/ui/Screen.jsx";
import { TERMS } from "./terms.js";

/* 도움말 내용. 단계마다 [큰 글씨, 작은 설명] */
const ALERT_OFF = {
  key: "alerts",
  icon: Bell,
  title: "알림이 안 올 때",
  steps: [["휴대폰 알림 다시 켜기", "휴대폰 설정 → 알림 → DEOKi 켬"]],
};
const TOPICS = {
  senior: [
    {
      key: "sensor",
      icon: Nfc,
      title: "혈당측정기 연결하기",
      steps: [
        ["설정 → 기기 연결 관리", "혈당측정기 연결하기 누르기"],
        ["쓰는 측정기 고르기", "측정기 회사 계정으로 로그인"],
        ["‘허용’ 누르기", "혈당이 자동으로 들어와요"],
      ],
    },
    {
      key: "input",
      icon: Pencil,
      title: "혈당 직접 입력하기",
      steps: [
        ["내 정보 → 혈당 직접입력", "아래 ‘직접 입력’ 누르기"],
        ["숫자 입력 → 저장", "잰 시간과 측정 시점도 골라요"],
      ],
    },
    {
      key: "sos",
      icon: Siren,
      title: "SOS 쓰는 법",
      steps: [
        ["빨간 응급 신고 버튼 3초 꾹", "노란 테두리가 다 찰 때까지"],
        ["실수로 눌렀을 때", "‘취소’를 누르면 보호자에게도 알려요"],
      ],
    },
    {
      key: "guardian",
      icon: User,
      title: "보호자 연결하기",
      steps: [
        ["설정 → 보호자 연결 관리", "이름과 연결 코드를 보호자에게 알려 주기"],
        ["보호자 요청 ‘승인’ 누르기", "승인하면 바로 연결돼요"],
      ],
    },
    ALERT_OFF,
    {
      key: "volume",
      icon: Volume2,
      title: "덕이 로봇 소리 바꾸기",
      steps: [["로봇 소리 크기 바꾸기", "설정 → 기기 연결 관리 → 로봇 소리 크기"]],
    },
  ],
  guardian: [
    {
      key: "link",
      icon: User,
      title: "돌보는 분 연결하기",
      steps: [
        ["사용자에게 연결 코드 받기", "사용자 앱 설정 → 보호자 연결 관리"],
        ["돌봄 → 돌보는 분 추가", "이름과 코드를 넣고 승인 기다리기"],
      ],
    },
    {
      key: "emergency",
      icon: Siren,
      title: "응급 알림 받았을 때",
      steps: [
        ["알림 눌러 상황 확인", "넘어짐 · 저혈당 · SOS 내용 보기"],
        ["전화하기 또는 119 신고", "확인했으면 ‘확인했어요’ 누르기"],
      ],
    },
    {
      key: "report",
      icon: ChartNoAxesColumn,
      title: "혈당 보고서 보기",
      steps: [["아래 ‘보고서’ 탭 누르기", "하루 · 평균 혈당 그래프 확인"]],
    },
    {
      key: "hospital",
      icon: ChartNoAxesColumn,
      title: "병원 제출용 리포트 만들기",
      steps: [
        ["돌봄 → 병원 제출용 혈당 리포트", "기간 고르기"],
        ["PDF 저장 · 공유 누르기", "저장하거나 인쇄해서 진료 때 보여 드려요"],
      ],
    },
    {
      key: "primary",
      icon: User,
      title: "주보호자 넘기기",
      steps: [
        ["돌보는 분 관리에서 이름 누르기", "‘주보호자 넘기기’ 누르기"],
        ["넘겨받을 분 고르기", "넘기면 나는 일반 보호자가 돼요"],
      ],
    },
    ALERT_OFF,
  ],
};

/** 도움말 목록 */
export function HelpPage({ guardian = false }) {
  const base = guardian ? "/g/settings/help" : "/settings/help";
  return (
    <Page title="도움말" back bell gap="gap-[10px]">
      <h2 className="text-body font-medium text-muted">사용법</h2>
      {TOPICS[guardian ? "guardian" : "senior"].map((t) => (
        <CardRow key={t.key} icon={t.icon} title={t.title} to={`${base}/${t.key}`} />
      ))}
      <h2 className="pt-sm text-body font-medium text-muted">더 알아보기</h2>
      <CardRow title={guardian ? "화면 안내서 (아이콘 · 색 뜻)" : "화면 안내서"} to={`${base}/guide`} />
      {TERMS.filter((t) => t.key !== "health").map((t) => (
        <CardRow key={t.key} title={t.title} to={`${base}/${t.key}`} />
      ))}
    </Page>
  );
}

/** 도움말 한 편. 한 단계씩 넘겨 봐요 */
export function HelpTopicPage({ guardian = false }) {
  const { topic } = useParams();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const found = TOPICS[guardian ? "guardian" : "senior"].find((t) => t.key === topic);
  const terms = TERMS.find((t) => t.key === topic);

  if (topic === "guide") return <GuidePage />;
  if (terms) {
    return (
      <Page title={terms.title} back bell>
        <p className="rounded-2xl bg-subtle p-xl text-body text-muted">{terms.body}</p>
      </Page>
    );
  }
  if (!found) return <Navigate to=".." relative="path" replace />;

  const { steps, icon: Icon, title } = found;
  const last = step === steps.length - 1;
  const [head, desc] = steps[step];
  return (
    <Page
      title={title}
      back
      bell
      actions={
        steps.length === 1 ? (
          <Button onClick={() => navigate(-1)}>다 봤어요</Button>
        ) : (
          <ButtonPair>
            <Button variant="secondary" onClick={() => (step === 0 ? navigate(-1) : setStep(step - 1))}>
              이전
            </Button>
            <Button onClick={() => (last ? navigate(-1) : setStep(step + 1))}>{last ? "다 봤어요" : "다음"}</Button>
          </ButtonPair>
        )
      }
    >
      <p className="text-center text-body font-bold text-brand-dark">
        {step + 1} / {steps.length}
      </p>
      <div className="flex min-h-[300px] flex-1 flex-col items-center justify-center gap-xl rounded-[20px] bg-brand-subtle" aria-hidden>
        <DeokiFace size={104} />
        <Icon size={40} className="text-brand" />
      </div>
      <h2 className="text-center text-[1.625rem] leading-[2.125rem] font-bold text-ink">{head}</h2>
      <p className="text-center text-title2 text-muted">{desc}</p>
      {steps.length > 1 && (
        <span className="flex items-center justify-center gap-sm" aria-hidden>
          {steps.map(([name], i) => (
            <span key={name} className={`rounded-full ${i === step ? "size-[10px] bg-brand" : "size-[8px] bg-line"}`} />
          ))}
        </span>
      )}
    </Page>
  );
}

const COLORS = [
  ["ok", "초록", "혈당이 목표 범위 안(70~180)이거나 잘 연결됨"],
  ["warn", "주황", "혈당이 목표보다 높거나 할 일을 놓침"],
  ["danger", "빨강", "혈당이 낮거나 매우 높음, 넘어짐 · SOS"],
  ["none", "회색", "연결이 끊겼거나 기록이 없음"],
];
const ICONS = [
  [Siren, "응급 신고 · 위급 알림"],
  [Droplet, "혈당 알림"],
  [Nfc, "혈당측정기"],
  [Bell, "받은 알림 보기"],
];

/** 화면 안내서 (아이콘 · 색 뜻) */
function GuidePage() {
  return (
    <Page title="화면 안내서" back bell gap="gap-xl">
      <section className="flex flex-col gap-md rounded-2xl border border-line p-lg">
        <h2 className="text-title2 font-bold text-ink">색 뜻</h2>
        {COLORS.map(([status, name, text]) => (
          <p key={status} className="flex items-center gap-md text-body text-ink">
            <span className={`size-[14px] shrink-0 rounded-full ${statusDot(status)}`} aria-hidden />
            <b className="w-[40px] shrink-0">{name}</b>
            <span>{text}</span>
          </p>
        ))}
      </section>
      <section className="flex flex-col gap-md rounded-2xl border border-line p-lg">
        <h2 className="text-title2 font-bold text-ink">아이콘 뜻</h2>
        {ICONS.map(([Icon, text]) => (
          <p key={text} className="flex items-center gap-md text-body text-ink">
            <Icon size={24} className="shrink-0 text-brand-dark" aria-hidden />
            {text}
          </p>
        ))}
      </section>
    </Page>
  );
}
