// [백엔드 임시 화면] 12-22 백엔드가 생성한 임시 화면이에요. 기능 확인용이라 디자인은 프론트엔드에서 확인 · 수정해 주세요. (새 화면: 사용자 연결관리)
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { fetchLinks, removeLink } from "../../api/auth.js";
import Button from "../../components/ui/Button.jsx";
import Notice from "../../components/ui/Notice.jsx";
import { useAuth } from "../../hooks/useAuth.js";

// 서버 Guardianship.MAX_SENIORS_PER_GUARDIAN과 같아요
const MAX_SENIORS = 5;
const LEVEL_TEXT = { primary: "주보호자", general: "일반보호자" };

/*
 * 보호자 · 설정 > 사용자 연결관리 (Figma 준비 중이라 기능만 먼저 만든 화면)
 * 내가 연결했거나 요청한 사용자 목록, 요청 취소 · 연결 해제, 사용자 더 연결하기
 */
export default function SeniorManagePage() {
  const { refresh } = useAuth();
  const navigate = useNavigate();
  const [links, setLinks] = useState(null);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(
    () =>
      fetchLinks().then(
        (data) => {
          setLinks(data.seniors);
          setError("");
        },
        (failure) => setError(failure.message),
      ),
    [],
  );

  useEffect(() => {
    load();
  }, [load]);

  const remove = async (linkId) => {
    setBusyId(linkId);
    setError("");
    try {
      await removeLink(linkId);
      await Promise.all([load(), refresh()]);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusyId(null);
    }
  };

  if (!links && !error) return <p className="py-3xl text-center text-body text-muted">연결 정보를 불러오는 중이에요</p>;

  const connected = links?.filter((l) => l.approved).length ?? 0;

  return (
    <main className="flex flex-col gap-xl px-lg pt-lg pb-2xl">
      {error && <Notice>{error}</Notice>}
      <section aria-label="내 사용자" className="flex flex-col gap-md">
        <h2 className="text-body font-bold text-ink">
          연결된 사용자 {connected}/{MAX_SENIORS}
        </h2>
        {links?.length === 0 && (
          <p className="rounded-xl bg-fill px-lg py-xl text-center text-body text-muted">아직 연결된 사용자가 없어요</p>
        )}
        {links?.map((link) => (
          <SeniorRow key={link.link_id} link={link} busy={busyId !== null} onRemove={() => remove(link.link_id)} />
        ))}
      </section>
      <Button disabled={connected >= MAX_SENIORS} onClick={() => navigate("/link")}>
        사용자 더 연결하기
      </Button>
    </main>
  );
}

function SeniorRow({ link, busy, onRemove }) {
  const [confirming, setConfirming] = useState(false);
  const action = link.approved ? "연결 해제" : "요청 취소";

  return (
    <div className="flex flex-col gap-md rounded-xl border border-line p-lg">
      <p className="flex flex-wrap items-center gap-sm text-body text-ink">
        <span className="font-bold">{link.name}</span>
        <span className="text-muted">{link.relation}</span>
        <span
          className={`rounded-lg px-sm py-xs text-caption font-medium ${
            link.approved ? "bg-ok-subtle text-ok-text" : "bg-fill text-muted"
          }`}
        >
          {link.approved ? LEVEL_TEXT[link.level] : "승인 기다리는 중"}
        </span>
      </p>
      {confirming ? (
        <>
          <p className="text-body text-ink">
            {link.approved ? `${link.name}님과 연결을 끊을까요?` : `${link.name}님에게 보낸 요청을 취소할까요?`}
          </p>
          <div className="flex gap-md">
            <Button variant="secondary" size="md" onClick={() => setConfirming(false)}>
              아니요
            </Button>
            <Button variant="cancel" size="md" disabled={busy} onClick={onRemove}>
              {action}
            </Button>
          </div>
        </>
      ) : (
        <Button variant="cancel" size="md" disabled={busy} onClick={() => setConfirming(true)}>
          {action}
        </Button>
      )}
    </div>
  );
}
