/*
 * 메뉴 구조. 하단 탭 · 전체 메뉴(서랍) · 보고서 종류가 같은 목록을 써요.
 */
import { ChartNoAxesColumn, Heart, House, Settings } from "lucide-react";

export const SENIOR_TABS = [
  { to: "/home", label: "처음으로" },
  { to: "/report", label: "보고서" },
  { sos: true },
  { to: "/my", label: "내 정보" },
  { to: "/settings", label: "설정" },
];

export const CAREGIVER_TABS = [
  { to: "/g/home", label: "홈", icon: House },
  { to: "/g/report", label: "보고서", icon: ChartNoAxesColumn },
  { to: "/g/care", label: "돌봄", icon: Heart },
  { to: "/g/settings", label: "설정", icon: Settings },
];

/** 보고서 종류. 사용자는 /report/…, 보호자는 /g/report/… 로 열어요 */
export const REPORT_TYPES = [
  { key: "daily", label: "하루 혈당 변화" },
  { key: "average", label: "평균 혈당" },
  { key: "target", label: "목표 혈당 시간" },
  { key: "high", label: "고혈당 횟수" },
  { key: "low", label: "저혈당 횟수" },
];

export const SENIOR_DRAWER = [
  { to: "/home", label: "처음으로" },
  { to: "/report", label: "보고서", children: REPORT_TYPES.map((t) => ({ to: `/report/${t.key}`, label: t.label })) },
  {
    to: "/my",
    label: "내 정보",
    children: [
      { to: "/my/profile", label: "개인정보 관리" },
      { to: "/my/calendar", label: "달력 · 일정 관리" },
      { to: "/my/glucose", label: "혈당 직접입력" },
    ],
  },
  {
    to: "/settings",
    label: "설정",
    children: [
      { to: "/settings/display", label: "화면 설정" },
      { to: "/settings/alerts", label: "알림 설정" },
      { to: "/settings/guardians", label: "보호자 연결 관리" },
      { to: "/settings/devices", label: "기기 연결 관리" },
      { to: "/settings/help", label: "도움말" },
    ],
  },
];
