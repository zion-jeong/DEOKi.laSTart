// [백엔드 임시 화면] 12-22 백엔드가 생성한 임시 화면이에요. 기능 확인용이라 디자인은 프론트엔드에서 확인 · 수정해 주세요. (새 화면: 보호자 연결관리)
import { useCallback, useEffect, useState } from "react";
import { Copy, RefreshCw } from "lucide-react";

import { approveLink, fetchLinkCode, fetchLinks, makePrimaryLink, reissueLinkCode, removeLink } from "../../api/auth.js";
import Button from "../../components/ui/Button.jsx";
import Notice from "../../components/ui/Notice.jsx";
import { useAuth } from "../../hooks/useAuth.js";

// 서버 Guardianship.MAX_GUARDIANS_PER_SENIOR와 같아요 (주보호자 1 + 일반보호자 2)
const MAX_GUARDIANS = 3;
const LEVEL_TEXT = { primary: "주보호자", general: "일반보호자" };

/*
 * 사용자 · 설정 > 보호자 연결관리 (Figma 준비 중이라 기능만 먼저 만든 화면)
 * 내 연결 코드(복사 · 재발급), 보호자 요청 승인 · 거절, 주보호자 바꾸기, 연결 해제
 */
export default function GuardianManagePage() {
  const { refresh } = useAuth();
  const [code, setCode] = useState("");
  const [links, setLinks] = useState(null);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(
    () =>
      fetchLinks().then(
        (data) => {
          setLinks(data.guardians);
          setError("");
        },
        (failure) => setError(failure.message),
      ),
    [],
  );

  useEffect(() => {
    load();
    fetchLinkCode().then((data) => setCode(data.code), () => {});
  }, [load]);

  /** 버튼 하나를 처리하고 목록 · 메뉴의 보호자 수를 새로 받아요 */
  const act = async (linkId, action) => {
    setBusyId(linkId);
    setError("");
    try {
      await action(linkId);
      await Promise.all([load(), refresh()]);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusyId(null);
    }
  };

  if (!links && !error) return <p className="py-3xl text-center text-body text-muted">보호자 정보를 불러오는 중이에요</p>;

  const waiting = links?.filter((l) => !l.approved) ?? [];
  const connected = links?.filter((l) => l.approved) ?? [];

  return (
    <main className="flex flex-col gap-2xl px-lg pt-lg pb-2xl">
      {error && <Notice>{error}</Notice>}
      {code && (
        <div className="flex flex-col gap-sm rounded-2xl bg-subtle p-xl">
          <p className="text-center text-caption text-muted">내 보호자 연결 코드 · 보호자에게 이름과 함께 알려 주세요</p>
          <LinkCode code={code} onChange={setCode} />
        </div>
      )}

      {waiting.length > 0 && (
        <section aria-label="승인 기다리는 요청" className="flex flex-col gap-md">
          <h2 className="text-body font-bold text-ink">승인 기다리는 요청 {waiting.length}</h2>
          {waiting.map((link) => (
            <div key={link.link_id} className="flex flex-col gap-md rounded-xl border border-line p-lg">
              <Person link={link} />
              <div className="flex gap-md">
                <Button variant="cancel" size="md" disabled={busyId !== null} onClick={() => act(link.link_id, removeLink)}>
                  거절
                </Button>
                <Button size="md" disabled={busyId !== null} onClick={() => act(link.link_id, approveLink)}>
                  승인
                </Button>
              </div>
            </div>
          ))}
        </section>
      )}

      <section aria-label="연결된 보호자" className="flex flex-col gap-md">
        <h2 className="text-body font-bold text-ink">
          연결된 보호자 {connected.length}/{MAX_GUARDIANS}
        </h2>
        {connected.length === 0 ? (
          <p className="rounded-xl bg-fill px-lg py-xl text-center text-body text-muted">
            아직 연결된 보호자가 없어요. 위 코드를 보호자에게 알려 주세요
          </p>
        ) : (
          connected.map((link) => (
            <Connected
              key={link.link_id}
              link={link}
              busy={busyId !== null}
              onPrimary={() => act(link.link_id, makePrimaryLink)}
              onRemove={() => act(link.link_id, removeLink)}
            />
          ))
        )}
      </section>
    </main>
  );
}

/**
 * 보호자 연결 코드 + 복사 · 재발급 아이콘. 가입 완료 화면에서도 같이 써요.
 * 재발급하면 이전 코드로는 새 요청을 못 해요 (연결된 보호자 · 대기 요청은 그대로).
 */
export function LinkCode({ code, onChange, className = "" }) {
  const [toast, setToast] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const flash = (text) => {
    setToast(text);
    setTimeout(() => setToast(""), 2000);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      flash("코드를 복사했어요");
    } catch {
      setError("복사하지 못했어요. 코드를 직접 알려 주세요.");
    }
  };

  const reissue = async () => {
    setBusy(true);
    setError("");
    try {
      const data = await reissueLinkCode();
      onChange(data.code);
      setConfirming(false);
      flash("연결 코드를 재발급했어요");
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-label="내 연결 코드" className={`flex flex-col items-center gap-md text-center ${className}`}>
      <div className="flex items-center gap-sm">
        <p
          className="text-[32px] leading-[40px] font-bold tracking-[0.1em] text-brand"
          aria-label={`연결 코드 ${code.split("").join(" ")}`}
        >
          {code.slice(0, 5)} {code.slice(5)}
        </p>
        <IconButton label="코드 복사" onClick={copy}>
          <Copy size={20} />
        </IconButton>
        <IconButton label="코드 재발급" onClick={() => setConfirming(true)}>
          <RefreshCw size={20} />
        </IconButton>
      </div>
      {confirming && (
        <div className="flex w-full flex-col gap-md rounded-xl border border-line bg-page p-lg">
          <p className="text-body text-ink">연결 코드를 재발급할까요?</p>
          <div className="flex gap-md">
            <Button variant="secondary" size="md" onClick={() => setConfirming(false)}>
              취소
            </Button>
            <Button size="md" disabled={busy} onClick={reissue}>
              {busy ? "재발급하는 중" : "재발급"}
            </Button>
          </div>
        </div>
      )}
      {toast && <p className="text-caption text-ok-text">{toast}</p>}
      {error && <Notice>{error}</Notice>}
    </section>
  );
}

function IconButton({ label, children, ...props }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className="flex size-[40px] cursor-pointer items-center justify-center rounded-lg text-muted active:bg-fill"
      {...props}
    >
      {children}
    </button>
  );
}

function Person({ link }) {
  return (
    <p className="flex flex-wrap items-center gap-sm text-body text-ink">
      <span className="font-bold">{link.name}</span>
      <span className="text-muted">{link.relation}</span>
      {link.level && (
        <span
          className={`rounded-lg px-sm py-xs text-caption font-medium ${
            link.level === "primary" ? "bg-brand-soft text-brand" : "bg-fill text-muted"
          }`}
        >
          {LEVEL_TEXT[link.level]}
        </span>
      )}
    </p>
  );
}

function Connected({ link, busy, onPrimary, onRemove }) {
  const [confirming, setConfirming] = useState(false);

  return (
    <div className="flex flex-col gap-md rounded-xl border border-line p-lg">
      <Person link={link} />
      {confirming ? (
        <>
          <p className="text-body text-ink">
            {link.name}님과 연결을 끊을까요?
            {link.level === "primary" && " 남은 보호자 중 먼저 연결된 분이 주보호자가 돼요."}
          </p>
          <div className="flex gap-md">
            <Button variant="secondary" size="md" onClick={() => setConfirming(false)}>
              취소
            </Button>
            <Button variant="cancel" size="md" disabled={busy} onClick={onRemove}>
              연결 끊기
            </Button>
          </div>
        </>
      ) : (
        <div className="flex gap-md">
          {link.level !== "primary" && (
            <Button variant="secondary" size="md" disabled={busy} onClick={onPrimary}>
              주보호자로 바꾸기
            </Button>
          )}
          <Button variant="cancel" size="md" disabled={busy} onClick={() => setConfirming(true)}>
            연결 해제
          </Button>
        </div>
      )}
    </div>
  );
}
