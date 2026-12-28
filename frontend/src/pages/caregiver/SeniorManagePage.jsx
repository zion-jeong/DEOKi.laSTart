import { ChevronRight, Plus } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { fetchLinks, removeLink } from "../../api/auth.js";
import { fetchCareGuardians, handOverPrimary } from "../../api/care.js";
import BottomSheet, { SheetClose } from "../../components/ui/BottomSheet.jsx";
import Button from "../../components/ui/Button.jsx";
import ConfirmDialog from "../../components/ui/ConfirmDialog.jsx";
import Notice from "../../components/ui/Notice.jsx";
import PersonRow, { SheetAction } from "../../components/ui/PersonRow.jsx";
import { Page } from "../../components/ui/Screen.jsx";
import { LoadState } from "../../components/ui/States.jsx";
import { useAuth } from "../../hooks/useAuth.js";
import { useCare } from "../../hooks/useCare.js";
import { useLoad } from "../../hooks/useLoad.js";

// 서버 Guardianship.MAX_SENIORS_PER_GUARDIAN과 같아요
const MAX_SENIORS = 5;

/*
 * 돌보는 분 관리 (Figma: 돌보는 분 관리 · 주보호자 넘기기)
 * 연결된 분과 승인을 기다리는 요청. 누르면 주보호자 넘기기 · 연결 끊기(요청 취소)
 */
export default function SeniorManagePage() {
  const { refresh } = useAuth();
  const care = useCare();
  const navigate = useNavigate();
  const state = useLoad(fetchLinks);
  const [picked, setPicked] = useState(null);
  const [step, setStep] = useState("menu"); // menu → (hand | cut)
  const links = state.data?.seniors ?? [];
  const connected = links.filter((l) => l.approved);
  const full = connected.length >= MAX_SENIORS;

  const open = (link) => {
    setPicked(link);
    setStep("menu");
  };
  const close = () => setPicked(null);
  const done = () => {
    close();
    state.reload();
    care.reload();
    refresh();
  };

  return (
    <Page
      title="돌보는 분 관리"
      back
      bell
      actions={
        <>
          {full && <p className="text-sub text-muted">돌보는 분은 최대 {MAX_SENIORS}명</p>}
          <Button disabled={full} onClick={() => navigate("/link")}>
            <Plus size={22} aria-hidden /> 돌보는 분 추가 (연결 코드)
          </Button>
        </>
      }
    >
      <LoadState state={state}>
        {() => (
          <>
            <div className="flex items-baseline justify-between px-xs">
              <h2 className="text-title1 font-bold text-ink">내가 돌보는 분</h2>
              <p className="text-title1 font-bold text-brand-dark">
                {connected.length} / {MAX_SENIORS}명
              </p>
            </div>
            <p className="-mb-sm px-xs text-sub font-medium text-muted">주보호자 일정 · 설정 바꾸기, 일반 보기만</p>
            {links.length === 0 && (
              <p className="rounded-2xl bg-subtle px-lg py-3xl text-center text-body text-muted">아직 연결된 분이 없어요</p>
            )}
            {links.map((link) => (
              <PersonRow
                key={link.link_id}
                person={link}
                onClick={() => open(link)}
                right={link.approved ? undefined : <span className="text-sub font-medium text-muted">승인 기다리는 중</span>}
              />
            ))}
          </>
        )}
      </LoadState>

      {picked && step === "menu" && (
        <BottomSheet onClose={close} label={`${picked.name}님`}>
          <h2 className="mb-md text-center text-title1 font-bold text-ink">
            {picked.name}님 ({picked.relation})
          </h2>
          {picked.level === "primary" && <SheetAction title="주보호자 넘기기" onClick={() => setStep("hand")} />}
          <SheetAction tone="danger" title={picked.approved ? "연결 끊기" : "요청 취소"} onClick={() => setStep("cut")} />
          <SheetClose onClick={close} />
        </BottomSheet>
      )}
      {picked && step === "hand" && <HandOver senior={picked} onClose={close} onDone={done} />}
      {picked && step === "cut" && (
        <ConfirmDialog
          title={picked.approved ? `${picked.name}님과 연결을 끊을까요?` : `${picked.name}님께 보낸 요청을 취소할까요?`}
          desc={picked.approved && "위급 알림과 혈당을 더는 볼 수 없어요."}
          confirm={picked.approved ? "연결 끊기" : "요청 취소"}
          cancel="닫기"
          variant="danger"
          cancelVariant="dangerLine"
          onConfirm={async () => {
            await removeLink(picked.link_id);
            done();
          }}
          onClose={close}
        />
      )}
    </Page>
  );
}

/** 누구에게 넘길까요? → 확인 */
function HandOver({ senior, onClose, onDone }) {
  const [load] = useState(() => () => fetchCareGuardians(senior.link_id));
  const state = useLoad(load);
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
                <PersonRow
                  key={g.link_id}
                  person={g}
                  onClick={() => setTo(g)}
                  right={<ChevronRight size={20} className="text-ink" aria-hidden />}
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
