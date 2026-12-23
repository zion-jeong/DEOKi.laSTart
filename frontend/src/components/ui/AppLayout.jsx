import { useEffect, useState } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";

import Drawer from "./Drawer.jsx";
import { CAREGIVER_DRAWER, CAREGIVER_TABS, SENIOR_DRAWER, SENIOR_TABS, titleFor } from "./menus.js";
import Notice from "./Notice.jsx";
import TabBar from "./TabBar.jsx";
import TopBar from "./TopBar.jsx";
import { useAuth } from "../../hooks/useAuth.js";

// /report는 /report/target으로 바로 넘어가요. 그래서 /report/target도 탭 첫 화면처럼 ☰ 메뉴와 "보고서" 제목을 보여줘요.
const TAB_ROOTS = [
  "/home",
  "/report",
  "/report/target",
  "/my",
  "/settings",
  "/sos",
  "/g/home",
  "/g/report",
  "/g/my",
  "/g/settings",
];
const EXTRA_TITLES = {
  "/sos": "SOS",
  "/report/target": "보고서",
  "/settings/guide": "서비스 이용방법",
  "/settings/glucose-meter": "혈당측정기 연동",
  "/glucose/new": "혈당 직접 입력",
  "/report/daily/detail": "일일 리포트",
  "/alerts": "알림",
  "/g/alerts": "알림",
};
// 벨을 숨기는 화면 (Figma: 일일 리포트는 ‹ 뒤로 + 제목만)
const NO_BELL = ["/report/daily/detail"];

/**
 * 로그인한 뒤 화면 틀 (Figma: TopBar · TabBar/사용자 · Drawer/전체 메뉴)
 * 탭 첫 화면: 왼쪽 ☰ 전체 메뉴 / 그 아래 화면: 왼쪽 뒤로가기
 */
export default function AppLayout({ role }) {
  const { user, logout, refresh } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [error, setError] = useState("");
  const { pathname } = useLocation();
  const navigate = useNavigate();

  const name = user.name || user.username;
  const isHome = pathname === "/home" || pathname === "/g/home";
  const showBack = !TAB_ROOTS.includes(pathname);
  const title = isHome ? `안녕하세요, ${name}님` : EXTRA_TITLES[pathname] || titleFor(pathname);
  const senior = role === "senior";

  // 화면을 옮길 때마다 🔔 안 읽은 개수를 새로 받아요 (휴대폰 푸시는 다음 단계)
  useEffect(() => {
    refresh();
  }, [pathname, refresh]);

  const profile = senior
    ? {
        emoji: "🧓",
        name,
        sub: user.guardian_count === undefined ? "사용자" : `사용자 · 보호자 ${user.guardian_count}명 연결`,
      }
    : {
        emoji: "👨‍👩‍👧",
        name,
        sub: user.linked_senior ? `보호자 · ${user.linked_senior.name}님과 연결` : "보호자",
      };

  const handleLogout = async () => {
    setMenuOpen(false);
    setError("");
    try {
      await logout();
      navigate("/start", { replace: true });
    } catch (failure) {
      setError(failure.message);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col bg-page pb-[84px]">
      <TopBar
        title={title}
        back={showBack}
        onMenu={showBack ? undefined : () => setMenuOpen(true)}
        menuPressed={menuOpen}
        bell={!NO_BELL.includes(pathname)}
        unread={user.unread_alerts ?? 0}
        onBell={() => navigate(senior ? "/alerts" : "/g/alerts")}
      />
      {error && (
        <div className="px-lg pt-md">
          <Notice>{error}</Notice>
        </div>
      )}
      <Outlet />
      <TabBar tabs={senior ? SENIOR_TABS : CAREGIVER_TABS} />
      <Drawer
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        items={senior ? SENIOR_DRAWER : CAREGIVER_DRAWER}
        profile={profile}
        onLogout={handleLogout}
      />
    </div>
  );
}
