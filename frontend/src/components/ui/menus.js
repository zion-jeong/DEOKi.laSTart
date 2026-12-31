/*
 * 메뉴 구조. 하단 탭과 보고서 종류예요.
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
  { key: "target", label: "목표 범위 안 시간" },
  { key: "high", label: "높은 혈당 횟수" },
  { key: "low", label: "낮은 혈당 횟수" },
  { key: "usage", label: "측정기 사용량" },
];
