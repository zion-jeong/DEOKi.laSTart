import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";

import { cancelSos, fetchSosProgress, sendSos } from "../../api/alerts.js";
import { spokenTime } from "../../components/charts/format.js";
import Button from "../../components/ui/Button.jsx";
import Notice from "../../components/ui/Notice.jsx";
import { useHold } from "../../hooks/useHold.js";

const PROGRESS_MS = 5000;

/*
 * 응급 신고 (Figma: USR_쉬운 응급 신고 647:1242 · 1246 / 쉬운 응급 신고 진행 647:1250)
 * 3초 누르면 서버로 보내고, 연결된 보호자 모두에게 알림이 저장돼요.
 * 덕이가 넘어짐을 보고 스스로 신고했으면(?auto=1) 신고 취소 없이 진행 상황만 보여요 (Figma 01 A′: 자동 신고).
 * "119에 신고 문자가 접수됐어요"는 서버가 접수했다고 알려 줄 때만 보여요.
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
        <p className="text-title1 font-bold text-ink">계속 안 되면 전화로 119에 알려 주세요</p>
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
        auto={params.get("auto") === "1"}
        onCancel={cancel}
        onBack={goHome}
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
        aria-label="응급 119, 3초 동안 누르세요"
        className="flex size-[300px] cursor-pointer touch-none items-center justify-center rounded-full select-none"
        style={{
          background: `conic-gradient(var(--color-sos-ring) ${progress * 360}deg, var(--color-sos-soft) ${progress * 360}deg)`,
        }}
        {...handlers}
      >
        <span className="flex size-[250px] items-center justify-center flex-col rounded-full bg-sos font-bold text-white">
          <span className="text-[36px] leading-[44px]">응급</span>
          <span className="text-[72px] leading-[76px]">119</span>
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

const AUTO_TEXT = {
  sent: "덕이가 넘어짐을 감지해\n119에 신고했어요",
  pending: "덕이가 넘어짐을 감지해\n119에 신고하고 있어요",
  failed: "119 신고를 보내지 못했어요\n전화로 119에 알려 주세요",
};

function Progress({ eventId, guardianCount, busy, error, auto, onCancel, onBack }) {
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

  let text = progress?.reported_119 ? "119에 신고 문자가 접수됐어요" : told;
  if (auto) text = AUTO_TEXT[progress?.report?.status ?? "pending"];

  return (
    <main className="flex min-h-dvh flex-col bg-subtle">
      <header className="flex min-h-[222px] flex-col items-center justify-center gap-sm bg-sos px-lg py-2xl text-center text-white">
        <h1 className="text-display font-bold">{auto ? "자동 신고" : "응급 신고"}</h1>
        <p className="text-title1 font-bold whitespace-pre-line" aria-live="polite">
          {text}
        </p>
      </header>
      <div className="flex flex-1 flex-col gap-xl px-2xl py-xl">
        {error && <Notice>{error}</Notice>}
        {progress?.guardians.length > 0 && (
          <section className="flex flex-col gap-md rounded-2xl bg-page p-xl" aria-label="보호자 확인">
            <h2 className="text-title2 font-medium text-muted">보호자 확인</h2>
            {progress.guardians.map((g) => (
              <p key={g.name} className="text-large text-ink">
                <span className="block font-bold">{g.name}</span>
                {g.confirmed_at ? (
                  <span className="block text-title1 font-bold text-ok-text">확인했어요 {spokenTime(g.confirmed_at)}</span>
                ) : (
                  <span className="block text-title1 text-muted">확인 기다리는 중</span>
                )}
              </p>
            ))}
          </section>
        )}
        {auto ? (
          <div className="mt-auto">
            <BackButton onClick={onBack} />
          </div>
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="mx-auto mt-auto flex min-h-[140px] w-[220px] cursor-pointer items-center justify-center rounded-3xl bg-sos-soft text-display font-bold text-sos disabled:opacity-40"
          >
            신고 취소
          </button>
        )}
      </div>
    </main>
  );
}
