import { ChevronDown } from "lucide-react";
import { useState } from "react";

import { fetchLinks, removeLink } from "../../api/auth.js";
import BottomSheet, { SheetClose } from "../../components/ui/BottomSheet.jsx";
import ConfirmDialog from "../../components/ui/ConfirmDialog.jsx";
import { Avatar } from "../../components/ui/list.jsx";
import { SheetAction } from "../../components/ui/PersonRow.jsx";
import { Page } from "../../components/ui/Screen.jsx";
import { LoadState } from "../../components/ui/States.jsx";
import { useAuth } from "../../hooks/useAuth.js";
import { useCare } from "../../hooks/useCare.js";
import { useLoad } from "../../hooks/useLoad.js";
import { HandOver } from "./HandOver.jsx";

// 서버 Guardianship.MAX_SENIORS_PER_GUARDIAN과 같아요
const MAX_SENIORS = 5;

/*
 * 설정 > 보호자 권한 설정 (Figma A′)
 * 돌보는 분마다 내 역할이 보이고, 누르면 주보호자 넘기기 · 연결 끊기(승인 전이면 요청 취소)
 */
export default function SeniorManagePage() {
  const { refresh } = useAuth();
  const care = useCare();
  const state = useLoad(fetchLinks);
  const [picked, setPicked] = useState(null);
  const [step, setStep] = useState("menu"); // menu → (hand | cut)
  const links = state.data?.seniors ?? [];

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
    <Page title="보호자 권한 설정" back gap="gap-sm">
      <LoadState state={state}>
        {() => (
          <>
            <div className="flex items-baseline justify-between px-xs">
              <h2 className="text-title1 font-bold text-ink">내가 돌보는 분</h2>
              <p className="text-title2 font-bold text-brand-dark">
                {links.filter((l) => l.approved).length} / {MAX_SENIORS}명
              </p>
            </div>
            <p className="px-xs text-sub font-medium text-brand-dark">‘내 역할’을 누르면 권한을 바꿀 수 있어요</p>
            {links.length === 0 && (
              <p className="rounded-2xl bg-subtle px-lg py-3xl text-center text-body text-muted">아직 연결된 분이 없어요</p>
            )}
            {links.map((link) => (
              <button
                key={link.link_id}
                type="button"
                onClick={() => open(link)}
                className="flex min-h-[70px] w-full cursor-pointer items-center gap-md rounded-[14px] border border-card-line bg-page px-lg py-md text-left active:bg-subtle"
              >
                <Avatar name={link.name} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-title2 font-bold text-ink">{link.name}님</span>
                  <span className="text-sub text-muted">{link.relation}</span>
                </span>
                {link.approved ? <MyRole level={link.level} /> : <span className="text-sub font-medium text-muted">승인 기다리는 중</span>}
              </button>
            ))}
          </>
        )}
      </LoadState>

      {picked && step === "menu" && (
        <BottomSheet onClose={close} label={`${picked.name}님`}>
          <h2 className="text-center text-title1 font-bold text-ink">
            {picked.name}님{picked.relation && ` (${picked.relation})`}
          </h2>
          <p className="mt-xs mb-md text-center text-caption text-muted">주보호자는 일정 · 설정 바꾸기, 일반은 읽기만</p>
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

function MyRole({ level }) {
  const primary = level === "primary";
  return (
    <span
      className={`flex shrink-0 items-center gap-[2px] rounded-full py-xs pr-sm pl-md text-caption font-bold ${
        primary ? "bg-brand text-on-brand" : "bg-fill text-muted"
      }`}
    >
      {primary ? "주보호자" : "일반"}
      <ChevronDown size={14} aria-hidden />
    </span>
  );
}
