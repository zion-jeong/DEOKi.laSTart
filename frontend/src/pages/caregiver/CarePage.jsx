import { ChartNoAxesColumn } from "lucide-react";
import { useCallback, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { removeLink } from "../../api/auth.js";
import { fetchHealth } from "../../api/profile.js";
import { DeokiFace, Silhouette } from "../../components/ui/Art.jsx";
import ConfirmDialog from "../../components/ui/ConfirmDialog.jsx";
import { CardRow, Fact, Row, Section } from "../../components/ui/list.jsx";
import { Page } from "../../components/ui/Screen.jsx";
import { LoadState } from "../../components/ui/States.jsx";
import { useAuth } from "../../hooks/useAuth.js";
import { useCare, useSubject } from "../../hooks/useCare.js";
import { useLoad } from "../../hooks/useLoad.js";
import { DIABETES_TYPES } from "../HealthPage.jsx";
import { PersonButton } from "./PersonSheet.jsx";

/* 돌봄 탭 (Figma: 돌봄 주보호자 · 일반 보호자). 일반 보호자는 '수정'이 보이지 않아요 */
export default function CarePage() {
  const { senior, linkId, canEdit } = useSubject();
  const { reload } = useCare();
  const { refresh } = useAuth();
  const navigate = useNavigate();
  const [cutting, setCutting] = useState(false);
  const base = `/g/care/${linkId}`;
  const health = useLoad(useCallback(() => fetchHealth(linkId), [linkId]));

  return (
    <Page title={`${senior.name}님`} left={<PersonButton add />} tab="guardian">
      <section className="flex items-center gap-lg">
        <Silhouette size={72} />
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
      <section className="flex flex-col gap-md rounded-2xl border border-line p-lg">
        <div className="flex items-center justify-between">
          <h2 className="text-title2 font-bold text-ink">건강 정보</h2>
          {canEdit && !health.error && (
            <Link to={`${base}/health`} className="-my-sm px-xs py-sm text-body font-medium text-brand-dark">
              수정
            </Link>
          )}
        </div>
        <LoadState state={health} notReady={<p className="text-body text-muted">서버가 준비되면 보여 드려요</p>}>
          {(data) => <Health data={data} />}
        </LoadState>
      </section>
      <CardRow
        icon={ChartNoAxesColumn}
        title="병원 제출용 혈당 리포트"
        desc="PDF로 저장해서 진료 때 보여 드려요"
        to={`${base}/hospital`}
      />
      <Section>
        <Row to={`${base}/calendar`} label="일정 관리" />
        <Row to={`${base}/alerts`} label="알림 설정" />
        <Row to="/g/care/people" label="돌보는 분 관리" />
      </Section>
      <button
        type="button"
        onClick={() => setCutting(true)}
        className="min-h-[44px] cursor-pointer self-center px-lg text-body font-medium text-sos"
      >
        연결 끊기
      </button>
      {cutting && (
        <ConfirmDialog
          title={`${senior.name}님과 연결을 끊을까요?`}
          desc="위급 알림과 혈당을 더는 볼 수 없어요."
          confirm="연결 끊기"
          variant="danger"
          cancelVariant="dangerLine"
          onConfirm={async () => {
            await removeLink(linkId);
            await refresh();
            reload();
            navigate("/g/home", { replace: true });
          }}
          onClose={() => setCutting(false)}
        />
      )}
    </Page>
  );
}

/** 연결 상태 알약. on이 undefined면 서버가 아직 알려주지 않는 상태 */
function DeviceChip({ to, name, on, face = false }) {
  return (
    <Link to={to} className="flex min-h-[36px] items-center gap-sm rounded-full bg-subtle px-md text-sub active:bg-fill">
      {face && <DeokiFace size={16} />}
      <span className="font-medium text-ink">{name}</span>
      {on !== undefined && (
        <span className="flex items-center gap-xs text-muted">
          <span className={`size-[8px] rounded-full ${on ? "bg-ok" : "bg-ink-disabled"}`} aria-hidden />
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
