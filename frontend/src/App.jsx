import { Navigate, Route, Routes } from "react-router-dom";

import AppLayout from "./components/ui/AppLayout.jsx";
import Button from "./components/ui/Button.jsx";
import InstallBanner from "./components/ui/InstallBanner.jsx";
import Notice from "./components/ui/Notice.jsx";
import { homePath, isGuardian, isSenior, useAuth } from "./hooks/useAuth.js";
import FindAccountPage from "./pages/auth/FindAccountPage.jsx";
import GuardianLinkPage from "./pages/auth/GuardianLinkPage.jsx";
import IntroPage, { isIntroSeen } from "./pages/auth/IntroPage.jsx";
import LoginPage from "./pages/auth/LoginPage.jsx";
import SignupDonePage from "./pages/auth/SignupDonePage.jsx";
import SignupFormPage from "./pages/auth/SignupFormPage.jsx";
import SignupRolePage from "./pages/auth/SignupRolePage.jsx";
import StartPage from "./pages/auth/StartPage.jsx";
import CaregiverHome from "./pages/caregiver/CaregiverHome.jsx";
import SeniorManagePage from "./pages/caregiver/SeniorManagePage.jsx";
import AlertsPage from "./pages/AlertsPage.jsx";
import PlaceholderPage from "./pages/PlaceholderPage.jsx";
import ReportAveragePage from "./pages/senior/ReportAveragePage.jsx";
import ReportCountPage from "./pages/senior/ReportCountPage.jsx";
import ReportDailyDetailPage from "./pages/senior/ReportDailyDetailPage.jsx";
import ReportDailyPage from "./pages/senior/ReportDailyPage.jsx";
import ReportSensorPage from "./pages/senior/ReportSensorPage.jsx";
import ReportTargetPage from "./pages/senior/ReportTargetPage.jsx";
import SeniorHome from "./pages/senior/SeniorHome.jsx";
import SensorConnectPage from "./pages/senior/SensorConnectPage.jsx";
import GuardianManagePage from "./pages/senior/GuardianManagePage.jsx";
import GlucoseInputPage from "./pages/senior/GlucoseInputPage.jsx";
import SettingsPage from "./pages/senior/SettingsPage.jsx";
import SosPage from "./pages/senior/SosPage.jsx";

/*
 * 화면 흐름: Figma 01_사용자 계정 · 화면흐름도 1_로그인가입_흐름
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

export default function App() {
  const { status, error, check } = useAuth();

  if (status === "loading") return <p className="p-6">불러오는 중입니다.</p>;
  if (status === "error") {
    return (
      <main className="mx-auto max-w-[448px] space-y-4 p-6">
        <Notice>{error}</Notice>
        <Button onClick={check}>다시 시도</Button>
      </main>
    );
  }

  return (
    <div className="mx-auto min-h-dvh max-w-[448px] bg-page shadow-[0_0_24px_#0000001a]">
      <InstallBanner />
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
          <Route
            path="/home"
            element={
              <main className="space-y-5 p-lg">
                <SeniorHome onSignedOut={check} />
              </main>
            }
          />
          <Route path="/sos" element={<SosPage />} />
          <Route path="/glucose/new" element={<GlucoseInputPage />} />
          <Route path="/alerts" element={<AlertsPage />} />
          <Route path="/report" element={<Navigate to="/report/target" replace />} />
          <Route path="/report/target" element={<ReportTargetPage onSignedOut={check} />} />
          <Route path="/report/low" element={<ReportCountPage kind="low" onSignedOut={check} />} />
          <Route path="/report/high" element={<ReportCountPage kind="high" onSignedOut={check} />} />
          <Route path="/report/average" element={<ReportAveragePage onSignedOut={check} />} />
          <Route path="/report/daily" element={<ReportDailyPage onSignedOut={check} />} />
          <Route path="/report/daily/detail" element={<ReportDailyDetailPage onSignedOut={check} />} />
          <Route path="/report/sensor" element={<ReportSensorPage onSignedOut={check} />} />
          <Route path="/report/*" element={<PlaceholderPage />} />
          <Route path="/my/*" element={<PlaceholderPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/settings/glucose-meter" element={<SensorConnectPage onSignedOut={check} />} />
          <Route path="/settings/guardians" element={<GuardianManagePage />} />
          <Route path="/settings/*" element={<PlaceholderPage />} />
        </Route>

        <Route
          element={
            <RequireRole allow={isGuardian}>
              <AppLayout role="caregiver" />
            </RequireRole>
          }
        >
          <Route path="/g/home" element={<CaregiverHome />} />
          <Route path="/g/settings/link" element={<SeniorManagePage />} />
          <Route path="/g/alerts" element={<AlertsPage />} />
          <Route path="/g/*" element={<PlaceholderPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  );
}
