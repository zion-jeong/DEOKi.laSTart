import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";

import { cancelSos, fetchSosProgress, sendSos } from "../../api/alerts.js";
import { formatTime } from "../../components/charts/format.js";
import Button from "../../components/ui/Button.jsx";
import Notice from "../../components/ui/Notice.jsx";
import { useHold } from "../../hooks/useHold.js";

const PROGRESS_MS = 5000;

/*
 * 응급 신고 (Figma: USR_쉬운 응급 신고 647:1242 · 1246 / 쉬운 SOS 진행 647:1250)
 * 3초 누르면 서버로 보내고, 연결된 보호자 모두에게 알림이 저장돼요.
 * "119에 신고문자가 접수되었습니다"는 서버가 접수했다고 알려 줄 때만 보여요.
 */
export default function SosPage() {
  const [params] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const eventId = params.get("event");
  const [status, setStatus] = useState(location.state?.send ? "sending" : "idle");
  const [error, setError] = useState("");
  const handled = useRef(null);

  const send = async () => {
    setStatus("sending");
    setError("");
    try {
      const data = await sendSos();
      // 새로고침해도 다시 보내지 않도록 주소를 바꿔 둬요
      navigate(`/sos?event=${data.event_id}`, { replace: true, state: { guardians: data.guardian_count } });
      setStatus("sent");
    } catch (failure) {
      setError(failure.message);
      setStatus("failed");
    }
  };

  // 탭에서 길게 눌러 들어왔으면 한 번만 보내요
  useEffect(() => {
    if (location.state?.send && handled.current !== location.key) {
      handled.current = location.key;
      send();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.key]);

  const cancel = async () => {
    setStatus("canceling");
    setError("");
    try {
      await cancelSos(eventId);
      setStatus("canceled");
    } catch (failure) {
      setError(failure.message);
      setStatus("sent");
    }
  };

  const goHome = () => navigate("/home", { replace: true });

  if (status === "sending") return <Message title="응급 신고를 보내는 중이에요" />;
  if (status === "failed") {
    return (
      <Message title="신고를 보내지 못했어요">
        <Notice>{error}</Notice>
        <Button variant="danger" className="min-h-[80px] text-large!" onClick={send}>
          다시 보내기
        </Button>
        <a
          href="tel:119"
          className="flex min-h-[80px] w-full items-center justify-center rounded-xl border-2 border-sos text-large font-bold text-sos"
        >
          119에 전화하기
        </a>
        <BackButton onClick={goHome} />
      </Message>
    );
  }
  if (status === "canceled") {
    return (
      <Message title="신고를 취소했어요" desc="보호자에게 취소했다고 알렸어요">
        <BackButton onClick={goHome} />
      </Message>
    );
  }
  if (eventId) {
    return (
      <Progress
        eventId={eventId}
        guardianCount={location.state?.guardians}
        busy={status === "canceling"}
        error={error}
        onCancel={cancel}
      />
    );
  }
  return <HoldScreen onSend={send} onBack={() => navigate(-1)} />;
}

function HoldScreen({ onSend, onBack }) {
  const { progress, handlers } = useHold(onSend);
  const holding = progress > 0;
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-3xl bg-page px-2xl py-3xl text-center">
      <p className="text-[2rem] leading-[2.5rem] font-bold whitespace-pre-line text-ink" aria-live="polite">
        {holding ? `손을 떼지 마세요\n${Math.ceil(3 - progress * 3)}초 더` : "빨간 버튼을\n3초 동안 꾹 누르세요"}
      </p>
      <button
        type="button"
        aria-label="응급 신고, 3초 동안 누르세요"
        className="flex size-[300px] cursor-pointer touch-none items-center justify-center rounded-full select-none"
        style={{
          background: `conic-gradient(var(--color-sos-ring) ${progress * 360}deg, var(--color-sos-soft) ${progress * 360}deg)`,
        }}
        {...handlers}
      >
        <span className="flex size-[250px] items-center justify-center rounded-full bg-sos text-[48px] leading-[56px] font-bold text-white">
          응급
          <br />
          신고
        </span>
      </button>
      <BackButton onClick={onBack} />
    </main>
  );
}

function BackButton({ onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="min-h-[80px] w-full cursor-pointer rounded-xl bg-fill text-[2rem] font-bold text-ink active:bg-line"
    >
      돌아가기
    </button>
  );
}

function Message({ title, desc, children }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-xl bg-page px-2xl py-3xl text-center">
      <h1 className="text-[2rem] leading-[2.5rem] font-bold text-ink">{title}</h1>
      {desc && <p className="text-title1 text-muted">{desc}</p>}
      {children && <div className="mt-lg flex w-full flex-col gap-md">{children}</div>}
    </main>
  );
}

function Progress({ eventId, guardianCount, busy, error, onCancel }) {
  const [progress, setProgress] = useState(null);

  const load = useCallback(() => fetchSosProgress(eventId), [eventId]);
  useEffect(() => {
    let alive = true;
    let timer = 0;
    const tick = () =>
      load().then(
        (data) => {
          if (!alive) return;
          setProgress(data);
          timer = setTimeout(tick, PROGRESS_MS);
        },
        // 서버에 진행 상황 API가 없으면 그만 물어요. 잠깐 끊긴 거면 다시 물어요
        (failure) => {
          if (alive && !failure.notReady) timer = setTimeout(tick, PROGRESS_MS);
        },
      );
    tick();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [load]);

  const count = progress?.guardians.length ?? guardianCount;
  const told =
    count === undefined
      ? "보호자에게 알렸어요"
      : count > 0
        ? `보호자 ${count}명에게 알렸어요`
        : "연결된 보호자가 없어요";

  return (
    <main className="flex min-h-dvh flex-col bg-subtle">
      <header className="flex min-h-[222px] flex-col items-center justify-center gap-sm bg-sos px-lg py-2xl text-center text-white">
        <h1 className="text-display font-bold">응급 신고</h1>
        <p className="text-title1 font-bold" aria-live="polite">
          {progress?.reported_119 ? "119에 신고문자가 접수되었습니다" : told}
        </p>
      </header>
      <div className="flex flex-1 flex-col gap-xl px-2xl py-xl">
        {error && <Notice>{error}</Notice>}
        {progress?.guardians.length > 0 && (
          <section className="flex flex-col gap-md rounded-2xl bg-page p-xl" aria-label="보호자 확인">
            <h2 className="text-title1 font-medium text-muted">보호자 확인</h2>
            {progress.guardians.map((g) => (
              <p key={g.name} className="text-large text-ink">
                <span className="block font-bold">{g.name}</span>
                {g.confirmed_at ? (
                  <span className="font-bold text-ok-text">확인했어요 {formatTime(g.confirmed_at)}</span>
                ) : (
                  <span className="text-muted">확인 기다리는 중</span>
                )}
              </p>
            ))}
          </section>
        )}
        {!progress?.reported_119 && (
          <a
            href="tel:119"
            className="flex min-h-[80px] items-center justify-center rounded-2xl border-2 border-sos bg-page text-[2rem] font-bold text-sos"
          >
            119에 전화하기
          </a>
        )}
        <button
          type="button"
          disabled={busy}
          onClick={onCancel}
          className="mx-auto mt-auto flex h-[140px] w-[220px] cursor-pointer items-center justify-center rounded-3xl bg-sos-soft text-display font-bold text-sos disabled:opacity-40"
        >
          취소
        </button>
      </div>
    </main>
  );
}
