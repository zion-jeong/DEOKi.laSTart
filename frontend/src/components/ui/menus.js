/*
 * 메뉴 구조 — 프론트엔드/메뉴구조도_v14_사용자용 · 보호자용 기준
 * 하단 탭과 전체 메뉴(서랍)가 같은 목록을 써요.
 */
import { BarChart3, House, Settings, User } from "lucide-react";

export const SENIOR_TABS = [
  { to: "/home", label: "홈", icon: House },
  { to: "/report", label: "보고서", icon: BarChart3 },
  { sos: true },
  { to: "/my", label: "마이", icon: User },
  { to: "/settings", label: "설정", icon: Settings },
];

export const CAREGIVER_TABS = [
  { to: "/g/home", label: "홈", icon: House },
  { to: "/g/report", label: "보고서", icon: BarChart3 },
  { to: "/g/my", label: "마이", icon: User },
  { to: "/g/settings", label: "설정", icon: Settings },
];

export const SENIOR_DRAWER = [
  { to: "/home", label: "홈" },
  {
    to: "/report",
    label: "보고서",
    children: [
      { to: "/report/target", label: "목표 혈당 시간" },
      { to: "/report/low", label: "저혈당 횟수" },
      { to: "/report/high", label: "고혈당 횟수" },
      { to: "/report/average", label: "평균 혈당" },
      { to: "/report/daily", label: "하루 혈당 변화" },
      { to: "/report/sensor", label: "측정기 사용량" },
    ],
  },
  {
    to: "/my",
    label: "마이페이지",
    children: [
      { to: "/my/profile", label: "개인정보 관리" },
      { to: "/my/calendar", label: "달력·일정관리" },
      { to: "/my/glucose", label: "혈당 기록" },
      { to: "/my/diary", label: "DEOKI 일지" },
    ],
  },
  {
    to: "/settings",
    label: "환경설정",
    children: [
      { to: "/settings/display", label: "화면설정" },
      { to: "/settings/alerts", label: "알림설정" },
      { to: "/settings/guardians", label: "보호자 연결관리" },
      { to: "/settings/deoki", label: "DEOKI 설정" },
    ],
  },
];

export const CAREGIVER_DRAWER = [
  { to: "/g/home", label: "홈" },
  {
    to: "/g/report",
    label: "보고서",
    children: [
      { to: "/g/report/target", label: "목표 혈당 시간" },
      { to: "/g/report/low", label: "저혈당 횟수" },
      { to: "/g/report/high", label: "고혈당 횟수" },
      { to: "/g/report/average", label: "평균 혈당" },
      { to: "/g/report/daily", label: "하루 혈당 변화" },
    ],
  },
  {
    to: "/g/my",
    label: "마이페이지",
    children: [
      { to: "/g/my/profile", label: "개인정보 수정" },
      { to: "/g/my/calendar", label: "달력" },
    ],
  },
  {
    to: "/g/settings",
    label: "환경설정",
    children: [
      { to: "/g/settings/sound", label: "소리설정" },
      { to: "/g/settings/display", label: "화면설정" },
      { to: "/g/settings/remote", label: "사용자 원격 설정" },
      { to: "/g/settings/link", label: "사용자 연결관리" },
      { to: "/g/settings/guide", label: "서비스 이용방법" },
    ],
  },
];

/** 경로로 메뉴 이름 찾기 (자리만 잡아둔 화면의 제목용) */
export function titleFor(path) {
  for (const m of [...SENIOR_DRAWER, ...CAREGIVER_DRAWER]) {
    if (m.to === path) return m.label;
    const c = m.children?.find((x) => x.to === path);
    if (c) return c.label;
  }
  return "";
}
