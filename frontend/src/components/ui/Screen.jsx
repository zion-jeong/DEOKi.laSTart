import { useDisplay } from "../../hooks/useDisplay.js";
import Chatbot from "./Chatbot.jsx";
import TopBar from "./TopBar.jsx";

/*
 * 화면 한 장의 기본 틀: 위 내용(스크롤) + 아래 고정 버튼 영역
 * Figma: "내용" (px 16, gap 16) / "아래 버튼" (pt 12, pb 34 안전영역)
 */
export function Screen({ children, className = "" }) {
  return <div className={`flex min-h-dvh flex-col bg-page ${className}`}>{children}</div>;
}

export function Content({ children, className = "", gap = "gap-lg" }) {
  return <main className={`flex flex-1 flex-col ${gap} px-lg pt-lg pb-lg ${className}`}>{children}</main>;
}

export function BottomActions({ children, className = "" }) {
  return (
    <div className={`sticky bottom-0 z-10 flex flex-col items-center gap-md bg-page px-lg pt-md pb-safe ${className}`}>
      {children}
    </div>
  );
}

/** 버튼 두 개를 나란히 (취소 · 저장하기) */
export function ButtonPair({ children }) {
  return <div className="flex w-full gap-md">{children}</div>;
}

/**
 * 로그인한 뒤 화면 틀: 상단바 + 내용 + 아래 버튼.
 * tab: 하단 탭이 보이는 첫 화면이면 "senior" | "guardian" (탭에 내용이 가리지 않게 아래를 비워요)
 * bell: 알림 벨. 뒤로가기가 있으면 저절로 없어요
 * chatbot: 보호자 탭 화면 왼쪽 아래 덕이 동그라미. 홈에는 카드 안에 채팅 아이콘이 있어서 꺼요. 설정에서 숨길 수 있어요
 * sub: 상단바 바로 아래 붙는 줄 (날짜 이동 줄)
 */
export function Page({ children, sub, actions, tab, gap = "gap-lg", className = "", bell = true, chatbot = true, ...bar }) {
  const { hideBot } = useDisplay();
  const floating = tab === "guardian" && chatbot && !hideBot;
  const room = { senior: "pb-[120px]", guardian: floating ? "pb-[156px]" : "pb-[96px]" }[tab] ?? "";
  return (
    <div className={`flex min-h-dvh flex-col bg-page ${room}`}>
      <TopBar bell={bell} {...bar} />
      {sub}
      <main className={`flex flex-1 flex-col ${gap} px-lg pt-lg pb-xl ${className}`}>{children}</main>
      {actions && <BottomActions>{actions}</BottomActions>}
      {floating && <Chatbot />}
    </div>
  );
}
