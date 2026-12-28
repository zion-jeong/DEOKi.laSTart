import { useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";

import { useAuth } from "../../hooks/useAuth.js";
import { CareProvider } from "../../hooks/useCare.js";
import { useAlertWatch } from "../../hooks/useAlertWatch.js";
import SeniorAlertPopup from "./SeniorAlertPopup.jsx";
import { GuardianTabBar, SeniorTabBar } from "./TabBar.jsx";

// 하단 탭이 보이는 화면 (Figma: 탭 첫 화면과 보고서만). 나머지는 ‹ 뒤로가기만 있어요
const SENIOR_ROOTS = /^\/(home|report(\/[a-z]+)?|my|settings)$/;
const GUARDIAN_ROOTS = /^\/g\/(home|report(\/[a-z]+)?|care|settings)$/;

/**
 * 로그인한 뒤 화면 틀. 상단바는 화면마다 Page가 그리고, 여기서는 하단 탭과 급한 알림을 맡아요.
 * 받은 알림은 Outlet context로 넘겨요: { alerts, reload }
 */
export default function AppLayout({ role }) {
  const { refresh } = useAuth();
  const { pathname } = useLocation();
  const watch = useAlertWatch();
  const senior = role === "senior";
  const tabs = (senior ? SENIOR_ROOTS : GUARDIAN_ROOTS).test(pathname);

  // 화면을 옮길 때마다 맨 위로 올리고, 안 읽은 알림 개수를 새로 받아요
  useEffect(() => {
    window.scrollTo(0, 0);
    refresh();
  }, [pathname, refresh]);

  if (!senior) {
    return (
      <CareProvider>
        <Outlet context={watch} />
        {tabs && <GuardianTabBar />}
      </CareProvider>
    );
  }
  return (
    <>
      <Outlet context={watch} />
      {tabs && <SeniorTabBar />}
      {pathname !== "/sos" && <SeniorAlertPopup {...watch} />}
    </>
  );
}
