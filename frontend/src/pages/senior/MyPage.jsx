import { useNavigate } from "react-router-dom";

import { fetchHealth } from "../../api/profile.js";
import { Silhouette } from "../../components/ui/Art.jsx";
import HealthCard from "../../components/ui/HealthCard.jsx";
import { Card, MenuRow } from "../../components/ui/list.jsx";
import { Page } from "../../components/ui/Screen.jsx";
import { SensorButton } from "../../components/ui/SensorConnect.jsx";
import { useAuth } from "../../hooks/useAuth.js";
import { useLoad } from "../../hooks/useLoad.js";
import { useSensor } from "../../hooks/useSensor.js";

const loadHealth = () => fetchHealth();

/* 내 정보 (Figma 01 A′). 측정기가 없으면 '혈당 기록' 대신 '혈당 직접 입력'이 보여요 */
export default function MyPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const sensor = useSensor();
  const health = useLoad(loadHealth);
  const linked = user.guardian_count === undefined ? "" : ` · 보호자 ${user.guardian_count}명 연결`;
  const off = !sensor.loading && !sensor.error && !sensor.data;
  return (
    <Page title="내 정보" left={<SensorButton />} tab="senior">
      <section className="flex items-center gap-lg px-xs py-md">
        <Silhouette size={56} />
        <span className="flex min-w-0 flex-col">
          <span className="text-title2 font-bold text-ink">{user.name || user.username}</span>
          <span className="text-body text-muted">사용자{linked}</span>
        </span>
      </section>
      <HealthCard state={health} onEdit={() => navigate("/my/health")} />
      <Card className="divide-y divide-line py-0!">
        <MenuRow to="/my/profile" label="개인정보 관리" />
        <MenuRow to="/my/schedule" label="오늘 일정" />
        {off ? <MenuRow to="/my/glucose/new" label="혈당 직접 입력" /> : <MenuRow to="/my/glucose" label="혈당 기록" />}
      </Card>
    </Page>
  );
}
