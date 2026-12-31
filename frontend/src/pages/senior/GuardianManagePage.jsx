import { Plus } from "lucide-react";
import { useState } from "react";

import { approveLink, fetchLinkCode, fetchLinks, makePrimaryLink, removeLink } from "../../api/auth.js";
import BottomSheet, { SheetClose } from "../../components/ui/BottomSheet.jsx";
import Button from "../../components/ui/Button.jsx";
import ConfirmDialog from "../../components/ui/ConfirmDialog.jsx";
import LinkCode from "../../components/ui/LinkCode.jsx";
import { Avatar } from "../../components/ui/list.jsx";
import Notice from "../../components/ui/Notice.jsx";
import PersonRow, { SheetAction } from "../../components/ui/PersonRow.jsx";
import { Page } from "../../components/ui/Screen.jsx";
import { LoadState } from "../../components/ui/States.jsx";
import { useAuth } from "../../hooks/useAuth.js";
import { useLoad } from "../../hooks/useLoad.js";

// 서버 Guardianship.MAX_GUARDIANS_PER_SENIOR와 같아요 (주보호자 1 + 일반 보호자 2)
const MAX_GUARDIANS = 3;

/*
 * 보호자 연결 관리 (Figma: USR_보호자 연결 647:916)
 * 주보호자 · 일반 보호자 목록, 누르면 주보호자로 바꾸기 · 연결 끊기, 아래 버튼으로 연결 코드 보기
 * 코드로 바로 연결되면 승인 칸은 나오지 않아요. 서버가 승인 대기(approved: false)로 줄 때만 보여요
 */
export default function GuardianManagePage() {
  const { refresh } = useAuth();
  const state = useLoad(fetchLinks);
  const [picked, setPicked] = useState(null); // 누른 보호자
  const [asking, setAsking] = useState(null); // "primary" | "remove"
  const [showCode, setShowCode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const links = state.data?.guardians ?? [];
  const waiting = links.filter((l) => !l.approved);
  const connected = links.filter((l) => l.approved);
  const primary = connected.find((l) => l.level === "primary");
  const general = connected.filter((l) => l.level !== "primary");
  const full = connected.length >= MAX_GUARDIANS;

  const done = () => {
    state.reload();
    refresh();
    setPicked(null);
    setAsking(null);
  };
  const answer = async (send, linkId) => {
    setBusy(true);
    setError("");
    try {
      await send(linkId);
      done();
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page
      title="보호자 연결 관리"
      back
      actions={
        <>
          {full && <p className="text-sub text-muted">일반 보호자는 최대 {MAX_GUARDIANS - 1}명</p>}
          <Button disabled={full} onClick={() => setShowCode(true)}>
            <Plus size={22} aria-hidden /> 보호자 추가 (연결 코드)
          </Button>
        </>
      }
    >
      <LoadState state={state}>
        {() => (
          <>
            <div className="flex items-baseline justify-between px-xs">
              <h2 className="text-title1 font-bold text-ink">연결된 보호자</h2>
              <p className="text-title1 font-bold text-brand-dark">
                {connected.length} / {MAX_GUARDIANS}명
              </p>
            </div>
            {error && <Notice>{error}</Notice>}
            {waiting.length > 0 && (
              <Group title="승인을 기다리는 분">
                {waiting.map((l) => (
                  <div key={l.link_id} className="flex flex-col gap-md rounded-[14px] border-2 border-brand-border bg-brand-subtle p-lg">
                    <span className="flex items-center gap-md">
                      <Avatar name={l.name} plain />
                      <span className="flex min-w-0 flex-col">
                        <span className="text-title2 font-bold text-ink">{l.name}님</span>
                        <span className="text-sub text-muted">{l.relation}</span>
                      </span>
                    </span>
                    <div className="flex gap-sm">
                      <Button variant="cancel" size="md" disabled={busy} onClick={() => answer(removeLink, l.link_id)}>
                        거절
                      </Button>
                      <Button size="md" disabled={busy} onClick={() => answer(approveLink, l.link_id)}>
                        승인
                      </Button>
                    </div>
                  </div>
                ))}
              </Group>
            )}
            {primary && (
              <Group title="주보호자 · 보기, 일정 · 설정 바꾸기">
                <PersonRow person={primary} onClick={() => setPicked(primary)} />
              </Group>
            )}
            {general.length > 0 && (
              <Group title="일반 보호자 · 보기만" right={`${general.length} / ${MAX_GUARDIANS - 1}명`}>
                {general.map((l) => (
                  <PersonRow key={l.link_id} person={l} onClick={() => setPicked(l)} />
                ))}
              </Group>
            )}
            {connected.length === 0 && (
              <p className="rounded-2xl bg-subtle px-lg py-3xl text-center text-body text-muted">
                연결된 보호자가 없어요.
                <br />
                아래 버튼을 눌러 코드를 알려 주세요
              </p>
            )}
          </>
        )}
      </LoadState>

      {picked && !asking && (
        <BottomSheet onClose={() => setPicked(null)} label={`${picked.name}님`}>
          <h2 className="mb-md text-center text-title1 font-bold text-ink">
            {picked.name}님{picked.relation && ` (${picked.relation})`}
          </h2>
          {picked.level !== "primary" && (
            <SheetAction title="주보호자로 바꾸기" desc="보기, 일정 · 설정 바꾸기" onClick={() => setAsking("primary")} />
          )}
          <SheetAction tone="danger" title="연결 끊기" onClick={() => setAsking("remove")} />
          <SheetClose onClick={() => setPicked(null)} />
        </BottomSheet>
      )}
      {asking === "primary" && (
        <ConfirmDialog
          title={`${picked.name}님을 주보호자로 바꿀까요?`}
          desc={primary && `${primary.name}님은 일반 보호자가 돼요.`}
          confirm="바꾸기"
          onConfirm={async () => {
            await makePrimaryLink(picked.link_id);
            done();
          }}
          onClose={() => setAsking(null)}
        />
      )}
      {asking === "remove" && (
        <ConfirmDialog
          title={`${picked.name}님과 연결을 끊을까요?`}
          desc={
            picked.level === "primary" && general.length > 0
              ? "남은 보호자 중 먼저 연결된 분이 주보호자가 돼요."
              : "위급할 때 알림을 받지 못해요."
          }
          confirm="연결 끊기"
          variant="danger"
          cancelVariant="dangerLine"
          onConfirm={async () => {
            await removeLink(picked.link_id);
            done();
          }}
          onClose={() => setAsking(null)}
        />
      )}
      {showCode && (
        <CodeSheet
          onClose={() => {
            setShowCode(false);
            done(); // 그사이 보호자가 코드를 입력했으면 목록에 바로 보여요
          }}
        />
      )}
    </Page>
  );
}

function Group({ title, right, children }) {
  return (
    <section className="flex flex-col gap-sm">
      <div className="flex justify-between px-xs text-sub font-medium text-muted">
        <h3>{title}</h3>
        {right && <span>{right}</span>}
      </div>
      {children}
    </section>
  );
}

function CodeSheet({ onClose }) {
  const state = useLoad(fetchLinkCode);
  return (
    <BottomSheet onClose={onClose} label="보호자 연결 코드">
      <h2 className="text-center text-title1 font-bold text-ink">보호자 연결 코드</h2>
      <p className="mt-xs mb-xl text-center text-body text-muted">보호자에게 이 코드를 알려 주세요</p>
      <LoadState state={state}>{(data) => <LinkCode data={data} />}</LoadState>
      <SheetClose onClick={onClose} />
    </BottomSheet>
  );
}
