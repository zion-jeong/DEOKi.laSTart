import { Bell, ChartNoAxesColumn, Droplet, Nfc, Pencil, Siren, User, Volume2 } from "lucide-react";
import { useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";

import { DeokiFace } from "../components/ui/Art.jsx";
import Button from "../components/ui/Button.jsx";
import { CardRow, statusDot } from "../components/ui/list.jsx";
import { ButtonPair, Page } from "../components/ui/Screen.jsx";
import { StatusMark } from "../components/ui/Status.jsx";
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
        ["내 정보 → 혈당 기록", "아래 ‘직접 입력’ 누르기"],
        ["숫자 입력 → 저장", "잰 시간과 측정 시점도 골라요"],
      ],
    },
    {
      key: "sos",
      icon: Siren,
      title: "응급 119 쓰는 법",
      steps: [
        ["빨간 응급 119 버튼 3초 꾹", "노란 테두리가 다 찰 때까지"],
        ["실수로 눌렀을 때", "‘취소’를 누르면 보호자에게도 알려요"],
      ],
    },
    {
      key: "guardian",
      icon: User,
      title: "보호자 연결하기",
      steps: [
        ["설정 → 보호자 연결 관리", "연결 코드를 보호자에게 알려 주기"],
        ["보호자가 3분 안에 입력하기", "승인 없이 바로 연결돼요"],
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
        ["돌봄 → 돌보는 분 추가", "3분 안에 코드를 넣으면 바로 연결"],
        ["관계 고르기", "딸 · 아들처럼 나와의 관계를 골라요"],
      ],
    },
    {
      key: "emergency",
      icon: Siren,
      title: "응급 알림 받았을 때",
      steps: [
        ["알림 눌러 상황 확인", "넘어짐 · 저혈당 · 응급 119 내용 보기"],
        ["신고 상황 확인 · 전화하기", "확인했으면 ‘상황 확인했어요’ 누르기"],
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
        ["돌봄 → 돌보는 분 누르기", "‘병원 제출용 리포트 만들기’ 누르기"],
        ["기간 고르기 → PDF 저장 · 공유", "저장하거나 인쇄해서 진료 때 보여 드려요"],
      ],
    },
    {
      key: "primary",
      icon: User,
      title: "주보호자 넘기기",
      steps: [
        ["설정 → 보호자 권한 설정", "이름을 누르고 ‘주보호자 넘기기’ 누르기"],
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
    <Page title="도움말" back gap="gap-[10px]">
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

  if (topic === "guide") return <GuidePage guardian={guardian} />;
  if (terms) {
    return (
      <Page title={terms.title} back>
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
  ["danger", "빨강", "혈당이 낮거나 매우 높음, 넘어짐 · 응급 119"],
  ["none", "회색", "연결이 끊겼거나 기록이 없음"],
];
// 보호자 화면은 색과 모양을 같이 써요 (level.js 기준)
const CARE_COLORS = [
  ["ok", "정상", "혈당이 목표 범위 안 (70~180)"],
  ["warn", "주의", "목표보다 조금 낮거나 높음 (54~69 · 181~250)"],
  ["danger", "위험", "54 미만이거나 250 초과, 넘어짐 · 응급 119"],
  ["none", "회색", "연결이 끊겼거나 기록이 없음"],
];
const ICONS = [
  [Siren, "응급 119 · 위급 알림"],
  [Droplet, "혈당 알림"],
  [Nfc, "혈당측정기"],
  [Bell, "받은 알림 보기"],
];

/** 화면 안내서 (아이콘 · 색 뜻) */
function GuidePage({ guardian }) {
  return (
    <Page title="화면 안내서" back gap="gap-xl">
      <section className="flex flex-col gap-md rounded-2xl border border-line p-lg">
        <h2 className="text-title2 font-bold text-ink">{guardian ? "색과 모양 뜻" : "색 뜻"}</h2>
        {(guardian ? CARE_COLORS : COLORS).map(([status, name, text]) => (
          <p key={status} className="flex items-center gap-md text-body text-ink">
            {guardian && status !== "none" ? (
              <StatusMark status={status} size={14} />
            ) : (
              <span className={`size-[14px] shrink-0 rounded-full ${statusDot(status)}`} aria-hidden />
            )}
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
