import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ChevronRight } from "lucide-react";

import Button from "../../components/ui/Button.jsx";
import { titleFor } from "../../components/ui/menus.js";
import Notice from "../../components/ui/Notice.jsx";
import { useAuth } from "../../hooks/useAuth.js";

const APP_VERSION = "1.0.0";

/* 이름은 menus.js에서 가져와요 (전체 메뉴와 항상 같은 이름) */
const APP_PATHS = ["/settings/display", "/settings/alerts", "/settings/guardians"];
const DEVICE_PATHS = ["/settings/deoki"];

const ROW =
  "flex min-h-[57px] w-full items-center justify-between border-b border-line px-xs text-left text-body font-medium text-ink";

/** 설정 첫 화면 (Figma: 설정 / 로그아웃 확인창). 상단바와 탭바는 AppLayout이 그려요. */
export default function SettingsPage() {
  const [confirming, setConfirming] = useState(false);

  return (
    <main className="flex flex-col gap-2xl px-lg pt-md pb-2xl">
      <Section title="앱 설정">
        {APP_PATHS.map((to) => (
          <LinkRow key={to} to={to} label={titleFor(to)} />
        ))}
      </Section>

      <Section title="기기 설정">
        {DEVICE_PATHS.map((to) => (
          <LinkRow key={to} to={to} label={titleFor(to)} />
        ))}
      </Section>

      <section>
        <div className={ROW}>
          앱 버전
          <span className="font-normal text-muted">{APP_VERSION}</span>
        </div>
        <LinkRow to="/settings/guide" label="서비스 이용방법" />
        <button type="button" onClick={() => setConfirming(true)} className={`${ROW} cursor-pointer active:bg-fill`}>
          로그아웃
          <Arrow />
        </button>
      </section>

      {confirming && <LogoutDialog onClose={() => setConfirming(false)} />}
    </main>
  );
}

function Section({ title, children }) {
  return (
    <section>
      <h2 className="px-xs pt-xs pb-[2px] text-caption text-muted">{title}</h2>
      {children}
    </section>
  );
}

function LinkRow({ to, label }) {
  return (
    <Link to={to} className={`${ROW} active:bg-fill`}>
      {label}
      <Arrow />
    </Link>
  );
}

function Arrow() {
  return <ChevronRight size={20} className="shrink-0 text-muted" aria-hidden />;
}

function LogoutDialog({ onClose }) {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const handleLogout = async () => {
    setBusy(true);
    setError("");
    try {
      await logout();
      navigate("/start", { replace: true });
    } catch (failure) {
      setError(failure.message);
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 mx-auto flex max-w-[448px] items-center justify-center px-lg"
      role="dialog"
      aria-modal="true"
      aria-labelledby="logout-title"
      aria-describedby="logout-desc"
    >
      <div className="absolute inset-0 bg-dim" onClick={onClose} />
      <div className="relative flex w-full max-w-[320px] flex-col gap-2xl rounded-2xl bg-page p-2xl">
        <div className="flex flex-col gap-sm">
          <h2 id="logout-title" className="text-title2 font-bold text-ink">
            로그아웃할까요?
          </h2>
          <p id="logout-desc" className="text-body text-muted">
            로그아웃해도 기록과 보호자 알림 모두 안전하게 유지돼요.
          </p>
        </div>
        {error && <Notice>{error}</Notice>}
        <div className="flex gap-sm">
          <Button variant="cancel" size="md" className="h-[56px]" onClick={onClose} autoFocus>
            취소
          </Button>
          <Button variant="primary" size="md" className="h-[56px]" onClick={handleLogout} disabled={busy}>
            로그아웃
          </Button>
        </div>
      </div>
    </div>
  );
}
