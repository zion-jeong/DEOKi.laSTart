import AppShell from "./components/ui/AppShell.jsx";
import Button from "./components/ui/Button.jsx";
import Notice from "./components/ui/Notice.jsx";
import { useAuth } from "./hooks/useAuth.js";
import LoginPage from "./pages/auth/LoginPage.jsx";
import CaregiverHome from "./pages/caregiver/CaregiverHome.jsx";
import SeniorHome from "./pages/senior/SeniorHome.jsx";

const CAREGIVER_ROLES = ["guardian", "care_worker"];

export default function App() {
  const { status, user, error, check, login, logout } = useAuth();

  if (status === "loading") return <p className="p-6">불러오는 중입니다.</p>;
  if (status === "error") {
    return (
      <main className="mx-auto max-w-md space-y-4 p-6">
        <Notice>{error}</Notice>
        <Button className="w-full" onClick={check}>
          다시 시도
        </Button>
      </main>
    );
  }
  if (status === "guest") return <LoginPage onLogin={login} />;

  return (
    <AppShell user={user} onLogout={logout}>
      {CAREGIVER_ROLES.includes(user.role) ? <CaregiverHome /> : <SeniorHome onSignedOut={check} />}
    </AppShell>
  );
}
