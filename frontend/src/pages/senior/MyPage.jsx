import { Silhouette } from "../../components/ui/Art.jsx";
import { Section, Row } from "../../components/ui/list.jsx";
import { Page } from "../../components/ui/Screen.jsx";
import { AlertBell } from "../../components/ui/TopBar.jsx";
import { useAuth } from "../../hooks/useAuth.js";

/* Figma: USR_마이페이지 (647:155) */
export default function MyPage() {
  const { user } = useAuth();
  const linked = user.guardian_count === undefined ? "" : ` · 보호자 ${user.guardian_count}명 연결`;
  return (
    <Page title="내 정보" left={<AlertBell />} tab="senior">
      <section className="flex items-center gap-lg border-b border-line px-xs pt-md pb-3xl">
        <Silhouette size={56} />
        <span className="flex min-w-0 flex-col gap-xs">
          <span className="text-title2 font-bold text-ink">{user.name || user.username}</span>
          <span className="text-caption text-muted">사용자{linked}</span>
        </span>
      </section>
      <Section>
        <Row to="/my/profile" label="개인정보 관리" />
        <Row to="/my/calendar" label="달력 · 일정 관리" />
        <Row to="/my/glucose" label="혈당 직접입력" />
      </Section>
    </Page>
  );
}
