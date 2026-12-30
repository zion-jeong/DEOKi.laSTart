import { Share2 } from "lucide-react";
import { useCallback, useState } from "react";
import { Link, useNavigate, useOutletContext } from "react-router-dom";

import { removeLink } from "../../api/auth.js";
import { fetchHealth } from "../../api/profile.js";
import { DeokiFace } from "../../components/ui/Art.jsx";
import Button from "../../components/ui/Button.jsx";
import ConfirmDialog from "../../components/ui/ConfirmDialog.jsx";
import { Card, Face, Fact, MenuRow } from "../../components/ui/list.jsx";
import { Page } from "../../components/ui/Screen.jsx";
import { LoadState } from "../../components/ui/States.jsx";
import { useAuth } from "../../hooks/useAuth.js";
import { useCare, useSubject } from "../../hooks/useCare.js";
import { useLoad } from "../../hooks/useLoad.js";
import { DIABETES_TYPES } from "../HealthPage.jsx";
import { alertOf, careStatus } from "./care.js";
import { RoleSheet } from "./HandOver.jsx";

/* 돌보는 분 한 명 (Figma A′: 돌봄 상세 주보호자 · 일반 보호자). 일반 보호자는 수정 · 권한 변경이 없고 읽기만 해요 */
export default function CarePage() {
  const { senior, linkId, canEdit } = useSubject();
  const { seniors, reload } = useCare();
  const { alerts } = useOutletContext();
  const { refresh } = useAuth();
  const navigate = useNavigate();
  const [sheet, setSheet] = useState(null); // role | cut
  const base = `/g/care/${linkId}`;
  const health = useLoad(useCallback(() => fetchHealth(linkId), [linkId]));
  const { status } = careStatus(senior, alertOf(alerts, senior, seniors.length));
  const note = canEdit ? undefined : "읽기만";
  const close = () => setSheet(null);

  return (
    <Page title={`${senior.name}님`} back onBack={() => navigate("/g/care")} tab="guardian" className="pt-md!" gap="gap-[14px]">
      <section className="flex items-center gap-lg">
        <Face name={senior.name} status={status} size={72} />
        <span className="flex min-w-0 flex-col">
          <span className="text-title1 font-bold text-ink">{senior.name}님</span>
          <span className="text-sub text-muted">
            {senior.relation}
            {senior.age ? ` · 만 ${senior.age}세` : ""}
          </span>
        </span>
      </section>
      <div className="flex flex-wrap gap-sm">
        <DeviceChip to={`${base}/devices`} name="덕이 로봇" on={senior.robot_connected} face />
        <DeviceChip to={`${base}/devices`} name="혈당측정기" on={senior.sensor_connected} />
      </div>
      <Card
        title="건강 정보"
        right={
          canEdit &&
          !health.error && (
            <Link to={`${base}/health`} className="-my-md px-xs py-md text-sub font-medium text-muted">
              수정
            </Link>
          )
        }
      >
        <LoadState state={health} notReady={<p className="text-body text-muted">서버가 준비되면 보여 드려요</p>}>
          {(data) => <Health data={data} />}
        </LoadState>
      </Card>
      <Button variant="share" size="md" className="font-bold!" onClick={() => navigate(`${base}/hospital`)}>
        <Share2 size={18} aria-hidden /> 병원 제출용 리포트 만들기
      </Button>
      <Card className="divide-y divide-line py-0!">
        <MenuRow to={`${base}/devices`} label="기기 관리" note={note} />
        <MenuRow to={`${base}/calendar`} label="일정 관리" note={note} />
        <MenuRow to={`${base}/alerts`} label="알림 설정" note={note} />
        {canEdit && <MenuRow label="권한 변경" onClick={() => setSheet("role")} />}
      </Card>
      <button
        type="button"
        onClick={() => setSheet("cut")}
        className="min-h-[44px] cursor-pointer self-center px-lg text-body font-medium text-sos"
      >
        연결 끊기
      </button>
      {sheet === "role" && (
        <RoleSheet
          senior={senior}
          onClose={close}
          onDone={() => {
            close();
            reload();
          }}
        />
      )}
      {sheet === "cut" && (
        <ConfirmDialog
          title={`${senior.name}님과 연결을 끊을까요?`}
          desc="위급 알림과 혈당을 더는 볼 수 없어요."
          confirm="연결 끊기"
          variant="danger"
          cancelVariant="dangerLine"
          onConfirm={async () => {
            await removeLink(linkId);
            await refresh();
            navigate("/g/care", { replace: true });
            reload();
          }}
          onClose={close}
        />
      )}
    </Page>
  );
}

/** 연결 상태 알약. on이 undefined면 서버가 아직 알려주지 않는 상태 */
function DeviceChip({ to, name, on, face = false }) {
  return (
    <Link to={to} className="flex min-h-[36px] items-center gap-sm rounded-full border border-card-line px-md text-sub active:bg-subtle">
      {face && <DeokiFace size={16} />}
      <span className="font-medium text-ink">{name}</span>
      {on !== undefined && (
        <span className={`flex items-center gap-xs font-medium ${on ? "text-ok-text" : "text-muted"}`}>
          <span className={`size-[8px] rounded-full ${on ? "bg-ok-text" : "bg-ink-disabled"}`} aria-hidden />
          {on ? "연결됨" : "연결 안 됨"}
        </span>
      )}
    </Link>
  );
}

function Health({ data }) {
  if (!data) return <p className="text-body text-muted">아직 적지 않았어요</p>;
  return (
    <dl className="flex flex-col gap-sm">
      <Fact label="나이">
        만 {data.age}세 · {data.gender === "male" ? "남성" : "여성"}
      </Fact>
      <Fact label="키 · 몸무게">
        {data.height_cm} cm · {data.weight_kg} kg
      </Fact>
      <Fact label="진단 유형">{DIABETES_TYPES.find((t) => t.value === data.diabetes_type)?.label}</Fact>
      <Fact label="목표 범위">
        {data.target_low} ~ {data.target_high} mg/dL
      </Fact>
    </dl>
  );
}
