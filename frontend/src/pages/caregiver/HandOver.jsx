import { ChevronRight } from "lucide-react";
import { useCallback, useState } from "react";

import { fetchCareGuardians, handOverPrimary } from "../../api/care.js";
import BottomSheet, { SheetClose } from "../../components/ui/BottomSheet.jsx";
import ConfirmDialog from "../../components/ui/ConfirmDialog.jsx";
import { LevelBadge } from "../../components/ui/controls.jsx";
import { DeokiProfile } from "../../components/ui/list.jsx";
import Notice from "../../components/ui/Notice.jsx";
import { SheetAction } from "../../components/ui/PersonRow.jsx";
import { LoadState } from "../../components/ui/States.jsx";
import { useLoad } from "../../hooks/useLoad.js";

/* 보호자 권한 시트 (Figma A′: 권한 변경 · 주보호자 넘기기). 돌봄 상세와 설정 > 보호자 권한 설정이 같이 써요 */

const useGuardians = (linkId) => useLoad(useCallback(() => fetchCareGuardians(linkId), [linkId]));

/** 돌봄 상세의 "권한 변경" → 넘기기 / 보호자별 권한 보기 */
export function RoleSheet({ senior, onClose, onDone }) {
  const state = useGuardians(senior.link_id);
  const [step, setStep] = useState("menu"); // menu → hand | list
  const guardians = state.data?.guardians;
  const primary = guardians?.filter((g) => g.level === "primary").length;

  if (step === "hand") return <HandOver senior={senior} onClose={onClose} onDone={onDone} />;
  if (step === "list") {
    return (
      <BottomSheet onClose={onClose} label="보호자별 권한">
        <h2 className="mb-xs text-center text-title1 font-bold text-ink">보호자별 권한</h2>
        <p className="mb-md text-center text-caption text-muted">주보호자는 일정 · 설정 바꾸기, 일반은 읽기만</p>
        <LoadState state={state} notReady={<Notice>서버가 준비되면 보여 드려요</Notice>}>
          {(data) => (
            <div className="flex flex-col gap-md">
              {data.guardians.map((g) => (
                <Guardian key={g.link_id} person={g} right={<LevelBadge level={g.level} />} />
              ))}
            </div>
          )}
        </LoadState>
        <SheetClose onClick={onClose} />
      </BottomSheet>
    );
  }
  return (
    <BottomSheet onClose={onClose} label="권한 변경">
      <div className="flex flex-col gap-sm">
        <SheetAction title="주보호자 넘기기" desc="다른 보호자에게 일정 · 설정 바꾸기 권한을 넘겨요" onClick={() => setStep("hand")} />
        <SheetAction
          title="보호자별 권한 보기"
          desc={guardians && `주보호자 ${primary}명 · 일반 보호자 ${guardians.length - primary}명`}
          onClick={() => setStep("list")}
        />
      </div>
      <SheetClose onClick={onClose} />
    </BottomSheet>
  );
}

/** 누구에게 넘길까요? → 확인 */
export function HandOver({ senior, onClose, onDone }) {
  const state = useGuardians(senior.link_id);
  const [to, setTo] = useState(null);

  if (to) {
    return (
      <ConfirmDialog
        title={`${to.name}님에게 주보호자를 넘길까요?`}
        desc="넘기면 나는 일반 보호자가 돼요."
        confirm="넘기기"
        onConfirm={async () => {
          await handOverPrimary(senior.link_id, to.link_id);
          onDone();
        }}
        onClose={() => setTo(null)}
      />
    );
  }
  return (
    <BottomSheet onClose={onClose} label="누구에게 넘길까요?">
      <h2 className="mb-md text-center text-title1 font-bold text-ink">누구에게 넘길까요?</h2>
      <LoadState
        state={state}
        notReady={<Notice>아직 이 앱에서 바로 넘길 수 없어요. 사용자 앱의 보호자 연결 관리에서 바꿔 주세요.</Notice>}
      >
        {({ guardians }) => {
          const others = guardians.filter((g) => !g.is_me);
          if (others.length === 0) {
            return <p className="py-xl text-center text-body text-muted">넘겨받을 다른 보호자가 없어요</p>;
          }
          return (
            <div className="flex flex-col gap-md">
              {others.map((g) => (
                <Guardian
                  key={g.link_id}
                  person={g}
                  onClick={() => setTo(g)}
                  right={<ChevronRight size={20} className="text-muted" aria-hidden />}
                />
              ))}
            </div>
          );
        }}
      </LoadState>
      <SheetClose onClick={onClose}>취소</SheetClose>
    </BottomSheet>
  );
}

/** 보호자 한 명 (덕이 얼굴 · 이름 · 관계) */
function Guardian({ person, onClick, right }) {
  const className = "flex min-h-[70px] w-full items-center gap-md rounded-[14px] border border-card-line bg-page px-lg py-md text-left";
  const body = (
    <>
      <DeokiProfile size={44} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-title2 font-bold text-ink">
          {person.name}님{person.is_me && " (나)"}
        </span>
        <span className="text-sub text-muted">{person.relation}</span>
      </span>
      {right}
    </>
  );
  return onClick ? (
    <button type="button" onClick={onClick} className={`${className} cursor-pointer active:bg-subtle`}>
      {body}
    </button>
  ) : (
    <div className={className}>{body}</div>
  );
}
