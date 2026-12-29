import { Info } from "lucide-react";

import { DeokiFace, DeokiLogo } from "./Art.jsx";
import Button from "./Button.jsx";
import Notice from "./Notice.jsx";

/** 앱을 여는 동안 (Figma: COM_로딩) */
export function LoadingScreen() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-3xl bg-page" aria-busy="true">
      <DeokiLogo spin />
      <Dots />
      <p className="text-body text-muted">잠시만 기다려 주세요</p>
    </main>
  );
}

export function Dots() {
  return (
    <span className="flex gap-sm" aria-hidden>
      {[0, 1, 2].map((i) => (
        <span key={i} className="size-[9px] animate-dot rounded-full bg-brand" style={{ animationDelay: `${i * 0.2}s` }} />
      ))}
    </span>
  );
}

/** 화면 안에서 불러오는 중. 남은 자리 가운데에 나와요. 한 화면에 하나만 써요 (두 개면 화면이 위아래로 갈라져 보여요) */
export function Loading({ label = "불러오는 중" }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-lg py-[64px]" role="status">
      <DeokiFace size={56} className="animate-coin" />
      <p className="text-body font-medium text-brand-dark">{label}</p>
      <Dots />
    </div>
  );
}

/** 서버에 아직 없는 기능. 값을 지어내지 않고 준비 중이라고 알려요 */
export function NotReady({ title = "준비 중이에요", desc = "서버가 준비되면 여기에서 볼 수 있어요" }) {
  return (
    <section className="flex flex-col items-center gap-md rounded-2xl bg-subtle px-xl py-3xl text-center">
      <DeokiFace size={64} />
      <p className="text-title2 font-bold text-ink">{title}</p>
      <p className="text-body text-muted">{desc}</p>
    </section>
  );
}

/**
 * useLoad 결과를 화면으로: 불러오는 중 · 준비 중 · 오류 · 내용(children 함수)
 */
export function LoadState({ state, children, notReady }) {
  if (state.loading) return <Loading />;
  if (state.error?.notReady) return notReady ?? <NotReady />;
  if (state.error) {
    return (
      <div className="flex flex-col gap-md">
        <Notice>{state.error.message}</Notice>
        <Button variant="secondary" size="md" onClick={state.reload}>
          다시 시도
        </Button>
      </div>
    );
  }
  return children(state.data);
}

/** 덕이 얼굴 + 한 줄 안내 (보고서 · 보호자 카드) */
export function DeokiLine({ children, line = true }) {
  return (
    <p className={`flex items-center gap-md px-xs py-sm text-sub font-medium text-ink ${line ? "border-b border-line pb-lg" : ""}`}>
      <DeokiFace size={26} />
      <span className="min-w-0">{children}</span>
    </p>
  );
}

/** ⓘ 작은 안내 줄 */
export function InfoLine({ children, box = false }) {
  return (
    <p className={`flex items-center gap-sm text-caption text-muted ${box ? "rounded-xl bg-subtle px-md py-md" : ""}`}>
      <Info size={18} className="shrink-0 text-ink" aria-hidden />
      <span className="min-w-0">{children}</span>
    </p>
  );
}
