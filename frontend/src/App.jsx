import { useLayoutEffect } from "react";
import { Navigate, Outlet, Route, Routes, useLocation, useOutletContext } from "react-router-dom";

import AppLayout from "./components/ui/AppLayout.jsx";
import Button from "./components/ui/Button.jsx";
import InstallBanner from "./components/ui/InstallBanner.jsx";
import Notice from "./components/ui/Notice.jsx";
import { Page } from "./components/ui/Screen.jsx";
import { LoadingScreen, LoadState } from "./components/ui/States.jsx";
import { homePath, isGuardian, isSenior, useAuth } from "./hooks/useAuth.js";
import { useCare, useSubject } from "./hooks/useCare.js";
import { useApplyDisplay } from "./hooks/useDisplay.js";
import { AccountPage, PasswordPage, ProfileEditPage, WithdrawPage } from "./pages/AccountPages.jsx";
import AlertSettingsPage from "./pages/AlertSettingsPage.jsx";
import AlertsPage from "./pages/AlertsPage.jsx";
import FindAccountPage from "./pages/auth/FindAccountPage.jsx";
import GuardianLinkPage from "./pages/auth/GuardianLinkPage.jsx";
import IntroPage, { isIntroSeen } from "./pages/auth/IntroPage.jsx";
import LoginPage from "./pages/auth/LoginPage.jsx";
import SignupDonePage from "./pages/auth/SignupDonePage.jsx";
import SignupFormPage from "./pages/auth/SignupFormPage.jsx";
import SignupRolePage from "./pages/auth/SignupRolePage.jsx";
import StartPage from "./pages/auth/StartPage.jsx";
import CalendarPage from "./pages/CalendarPage.jsx";
import CareAlertPage from "./pages/caregiver/CareAlertPage.jsx";
import CareAlertsPage from "./pages/caregiver/CareAlertsPage.jsx";
import CaregiverHome, { NoSenior } from "./pages/caregiver/CaregiverHome.jsx";
import CareListPage from "./pages/caregiver/CareListPage.jsx";
import CarePage from "./pages/caregiver/CarePage.jsx";
import { CareAveragePage, CareCountPage, CareDailyPage, CareTargetPage } from "./pages/caregiver/CareReportPages.jsx";
import CareSettingsPage from "./pages/caregiver/CareSettingsPage.jsx";
import EmergencyPage from "./pages/caregiver/EmergencyPage.jsx";
import HospitalPage from "./pages/caregiver/HospitalPage.jsx";
import SeniorManagePage from "./pages/caregiver/SeniorManagePage.jsx";
import DevicesPage from "./pages/DevicesPage.jsx";
import DisplayPage from "./pages/DisplayPage.jsx";
import HealthPage from "./pages/HealthPage.jsx";
import { HelpPage, HelpTopicPage } from "./pages/HelpPages.jsx";
import ScheduleFormPage from "./pages/ScheduleFormPage.jsx";
import GlucoseInputPage from "./pages/senior/GlucoseInputPage.jsx";
import GlucoseLogPage from "./pages/senior/GlucoseLogPage.jsx";
import GuardianManagePage from "./pages/senior/GuardianManagePage.jsx";
import MyPage from "./pages/senior/MyPage.jsx";
import ReportAveragePage from "./pages/senior/ReportAveragePage.jsx";
import ReportCountPage from "./pages/senior/ReportCountPage.jsx";
import ReportDailyPage from "./pages/senior/ReportDailyPage.jsx";
import ReportTargetPage from "./pages/senior/ReportTargetPage.jsx";
import RobotPage from "./pages/senior/RobotPage.jsx";
import SeniorHome from "./pages/senior/SeniorHome.jsx";
import SensorConnectPage from "./pages/senior/SensorConnectPage.jsx";
import SosPage from "./pages/senior/SosPage.jsx";
import SensorUsagePage from "./pages/SensorUsagePage.jsx";
import SettingsPage from "./pages/SettingsPage.jsx";

/*
 * 화면 흐름: Figma 01_1 사용자 · 02_1 보호자
 * 앱 열기 → 로그인돼 있나? → (아니오) 처음 실행? → 소개 4장 / 시작 화면
 */
function Entry() {
  const { user } = useAuth();
  if (user) return <Navigate to={homePath(user)} replace />;
  return <Navigate to={isIntroSeen() ? "/start" : "/intro"} replace />;
}

/** 로그인하고, 역할이 맞아야 들어가는 화면 */
function RequireRole({ allow, children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/start" replace />;
  if (!allow(user)) return <Navigate to="/" replace />;
  return children;
}

/** 로그인한 사람만 (역할 상관없이) */
function RequireLogin({ children }) {
  const { user } = useAuth();
  return user ? children : <Navigate to="/start" replace />;
}

/**
 * 돌보는 분 한 명을 보는 화면(보고서 · 돌봄)의 문.
 * 누구를 볼지 정해진 뒤에만 열어요. 안 그러면 보호자 본인의 정보를 부르게 돼요.
 */
function RequireSenior() {
  const care = useCare();
  const { senior } = useSubject();
  const context = useOutletContext();
  if (senior) return <Outlet context={context} />;
  return (
    <Page title="돌봄" bell tab="guardian" className="px-0!">
      <LoadState state={care}>{() => <NoSenior />}</LoadState>
    </Page>
  );
}

/** 주보호자만 바꿀 수 있는 화면 */
function PrimaryOnly() {
  const { canEdit } = useSubject();
  const context = useOutletContext();
  return canEdit ? <Outlet context={context} /> : <Navigate to="/g/care" replace />;
}

const ACCOUNT = (
  <>
    <Route index element={<AccountPage />} />
    <Route path="edit" element={<ProfileEditPage />} />
    <Route path="password" element={<PasswordPage />} />
    <Route path="withdraw" element={<WithdrawPage />} />
  </>
);

export default function App() {
  const { status, error, check } = useAuth();
  const dim = useApplyDisplay();
  const { pathname } = useLocation();

  // 새 화면이 그려지기 전에 맨 위로 올려요. 그린 뒤에 올리면 화면이 한 번 튀어요
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  if (status === "loading") return <LoadingScreen />;
  if (status === "error") {
    return (
      <main className="mx-auto flex max-w-[448px] flex-col gap-lg p-2xl">
        <Notice>{error}</Notice>
        <Button onClick={check}>다시 시도</Button>
      </main>
    );
  }

  return (
    <div className="mx-auto min-h-dvh max-w-[448px] bg-page shadow-[0_0_24px_#0000001a]">
      {import.meta.env.MODE !== "preview" && <InstallBanner />}
      {dim > 0 && <div className="pointer-events-none fixed inset-0 z-[55] bg-black" style={{ opacity: dim }} aria-hidden />}
      <Routes>
        <Route path="/" element={<Entry />} />
        <Route path="/intro" element={<IntroPage />} />
        <Route path="/start" element={<StartPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/find" element={<FindAccountPage />} />
        <Route path="/signup" element={<SignupRolePage />} />
        <Route path="/signup/senior" element={<SignupFormPage role="senior" />} />
        <Route path="/signup/guardian" element={<SignupFormPage role="guardian" />} />
        <Route
          path="/signup/done"
          element={
            <RequireLogin>
              <SignupDonePage />
            </RequireLogin>
          }
        />
        <Route
          path="/link"
          element={
            <RequireRole allow={isGuardian}>
              <GuardianLinkPage />
            </RequireRole>
          }
        />

        <Route
          element={
            <RequireRole allow={isSenior}>
              <AppLayout role="senior" />
            </RequireRole>
          }
        >
          <Route path="/home" element={<SeniorHome />} />
          <Route path="/sos" element={<SosPage />} />
          <Route path="/alerts" element={<AlertsPage />} />
          <Route path="/report">
            <Route index element={<Navigate to="daily" replace />} />
            <Route path="daily" element={<ReportDailyPage />} />
            <Route path="average" element={<ReportAveragePage />} />
            <Route path="target" element={<ReportTargetPage />} />
            <Route path="high" element={<ReportCountPage key="high" kind="high" />} />
            <Route path="low" element={<ReportCountPage key="low" kind="low" />} />
          </Route>
          <Route path="/my" element={<MyPage />} />
          <Route path="/my/profile">{ACCOUNT}</Route>
          <Route path="/my/health" element={<HealthPage />} />
          <Route path="/my/calendar" element={<CalendarPage />} />
          <Route path="/my/calendar/new" element={<ScheduleFormPage />} />
          <Route path="/my/calendar/:scheduleId" element={<ScheduleFormPage />} />
          <Route path="/my/glucose" element={<GlucoseLogPage />} />
          <Route path="/my/glucose/new" element={<GlucoseInputPage />} />
          <Route path="/my/glucose/:readingId" element={<GlucoseInputPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/settings/display" element={<DisplayPage />} />
          <Route path="/settings/alerts" element={<AlertSettingsPage />} />
          <Route path="/settings/guardians" element={<GuardianManagePage />} />
          <Route path="/settings/devices" element={<DevicesPage />} />
          <Route path="/settings/devices/usage" element={<SensorUsagePage />} />
          <Route path="/settings/devices/connect" element={<SensorConnectPage />} />
          <Route path="/settings/devices/robot" element={<RobotPage />} />
          <Route path="/settings/help" element={<HelpPage />} />
          <Route path="/settings/help/:topic" element={<HelpTopicPage />} />
          {/* 예전 주소. 서버가 측정기 연동 뒤 돌려보내는 주소로도 쓰여요 */}
          <Route path="/settings/glucose-meter" element={<SensorConnectPage />} />
        </Route>

        <Route
          element={
            <RequireRole allow={isGuardian}>
              <AppLayout role="guardian" />
            </RequireRole>
          }
        >
          <Route path="/g/home" element={<CaregiverHome />} />
          <Route path="/g/alerts" element={<CareAlertsPage />} />
          <Route path="/g/emergency/:alertId" element={<EmergencyPage />} />
          <Route element={<RequireSenior />}>
            <Route path="/g/report">
              <Route index element={<Navigate to="daily" replace />} />
              <Route path="daily" element={<CareDailyPage />} />
              <Route path="average" element={<CareAveragePage />} />
              <Route path="target" element={<CareTargetPage />} />
              <Route path="high" element={<CareCountPage key="high" kind="high" />} />
              <Route path="low" element={<CareCountPage key="low" kind="low" />} />
            </Route>
            <Route path="/g/care" element={<CareListPage />} />
            <Route path="/g/care/:linkId">
              <Route index element={<CarePage />} />
              <Route path="calendar" element={<CalendarPage />} />
              <Route path="devices" element={<DevicesPage />} />
              <Route path="devices/usage" element={<SensorUsagePage />} />
              <Route path="alerts" element={<CareAlertPage />} />
              <Route path="hospital" element={<HospitalPage />} />
              <Route element={<PrimaryOnly />}>
                <Route path="health" element={<HealthPage />} />
                <Route path="calendar/new" element={<ScheduleFormPage />} />
                <Route path="calendar/:scheduleId" element={<ScheduleFormPage />} />
              </Route>
            </Route>
          </Route>
          <Route path="/g/settings" element={<CareSettingsPage />} />
          <Route path="/g/settings/account">{ACCOUNT}</Route>
          <Route path="/g/settings/roles" element={<SeniorManagePage />} />
          <Route path="/g/settings/help" element={<HelpPage guardian />} />
          <Route path="/g/settings/help/:topic" element={<HelpTopicPage guardian />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  );
}
