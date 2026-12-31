import { ChevronRight, Plus } from "lucide-react";
import { Link, useNavigate, useOutletContext } from "react-router-dom";

import Button from "../../components/ui/Button.jsx";
import { Card, DeokiProfile, Face, MenuRow } from "../../components/ui/list.jsx";
import { Page } from "../../components/ui/Screen.jsx";
import { StatusChip } from "../../components/ui/Status.jsx";
import { useAuth } from "../../hooks/useAuth.js";
import { useCare } from "../../hooks/useCare.js";
import { alertOf, byUrgency, careStatus } from "./care.js";

/* 돌봄 탭 첫 화면 (Figma A′: 돌봄 목록). 급한 분부터 보이고, 누르면 그 분 화면으로 가요 */
export default function CareListPage() {
  const { user } = useAuth();
  const { seniors } = useCare();
  const { alerts } = useOutletContext();
  const navigate = useNavigate();

  return (
    <Page title="돌봄" tab="guardian" className="pt-md!" gap="gap-md">
      <section className="flex items-center gap-lg">
        <DeokiProfile size={64} />
        <span className="flex min-w-0 flex-col">
          <span className="text-title1 font-bold text-ink">{user.name}님</span>
          <span className="text-sub text-muted">보호자 · {seniors.length}명 연결 중</span>
        </span>
      </section>
      <h2 className="flex items-baseline gap-sm text-title2 font-bold text-ink">
        돌보는 분 <span className="text-sub font-medium text-muted">{seniors.length}명</span>
      </h2>
      <Card className="py-xs!">
        <ul className="divide-y divide-line">
          {byUrgency(seniors, alerts).map((s) => {
            const { status, text } = careStatus(s, alertOf(alerts, s, seniors.length));
            return (
              <li key={s.link_id}>
                <Link to={`/g/care/${s.link_id}`} className="flex min-h-[80px] items-center gap-md py-md active:bg-subtle">
                  <Face name={s.name} status={status} size={52} />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-title2 font-bold text-ink">{s.name}님</span>
                    <span className="text-caption text-muted">{[...new Set([s.relation, text])].filter(Boolean).join(" · ")}</span>
                  </span>
                  <StatusChip status={status} />
                  <ChevronRight size={20} className="shrink-0 text-muted" aria-hidden />
                </Link>
              </li>
            );
          })}
        </ul>
      </Card>
      {user.waiting_count > 0 && (
        <Card className="py-xs!">
          <MenuRow to="/g/settings/roles" label="승인을 기다리는 요청" note={`${user.waiting_count}건`} />
        </Card>
      )}
      <Button variant="secondary" size="md" onClick={() => navigate("/link")}>
        <Plus size={20} aria-hidden /> 돌보는 분 추가 (연결 코드)
      </Button>
    </Page>
  );
}
