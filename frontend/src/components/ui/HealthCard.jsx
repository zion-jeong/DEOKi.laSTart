import { personLine } from "../../pages/age.js";
import { typeName } from "../../pages/HealthPage.jsx";
import { Card, Fact } from "./list.jsx";
import { LoadState } from "./States.jsx";

/* 건강 정보 카드 (Figma: 내 정보 · 돌봄 상세). state는 useLoad(fetchHealth) 결과, onEdit이 없으면 보기만 */
export default function HealthCard({ state, onEdit }) {
  return (
    <Card>
      <div className="mb-md flex items-center justify-between gap-md">
        <h2 className="text-title2 font-bold text-ink">건강 정보</h2>
        {onEdit && !state.loading && !state.error && (
          <button type="button" onClick={onEdit} className="-my-md min-h-[48px] cursor-pointer px-xs text-sub font-medium text-muted">
            {state.data ? "수정" : "적기"}
          </button>
        )}
      </div>
      <LoadState state={state} notReady={<p className="text-body text-muted">서버가 준비되면 보여 드려요</p>}>
        {(data) =>
          data ? (
            <dl className="flex flex-col gap-sm">
              <Fact label="나이 · 성별">{personLine(data)}</Fact>
              <Fact label="키 · 몸무게">
                {data.height_cm} cm · {data.weight_kg} kg
              </Fact>
              <Fact label="진단 유형">{typeName(data.diabetes_type)}</Fact>
              <Fact label="목표 범위">
                {data.target_low} ~ {data.target_high} mg/dL
              </Fact>
            </dl>
          ) : (
            <p className="text-body text-muted">아직 적지 않았어요</p>
          )
        }
      </LoadState>
    </Card>
  );
}
