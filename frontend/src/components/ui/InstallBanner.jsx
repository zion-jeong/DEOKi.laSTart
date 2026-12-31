import { Download, Share, X } from "lucide-react";
import { useEffect, useState } from "react";

/*
 * 화면 맨 위 앱 설치 안내.
 * 안드로이드 · PC 크롬/엣지: [설치]를 누르면 브라우저 설치 창이 뜬다 (beforeinstallprompt).
 * 아이폰 · 아이패드: 설치 버튼을 쓸 수 없어 "공유 → 홈 화면에 추가"를 안내한다.
 * 설치한 앱으로 열었거나, 설치를 지원하지 않는 브라우저면 보이지 않는다.
 * 설치 창은 HTTPS와 서비스워커(배포 빌드에서만 등록)가 있어야 떠서, 개발 서버에서는 아이폰 안내 외엔 보이지 않는다.
 */
const DISMISS_KEY = "deoki-install-dismissed";
const readDismissed = () => {
  try {
    return sessionStorage.getItem(DISMISS_KEY) === "1";
  } catch {
    return false; // 저장이 막힌 브라우저
  }
};

// 브라우저가 화면이 그려지기 전에 이벤트를 보낼 수 있어 파일을 읽는 즉시 받아 둔다.
let savedPrompt = null;
const listeners = new Set();
const notify = () => listeners.forEach((listener) => listener());

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault(); // 브라우저 기본 안내 대신 이 배너를 쓴다
  savedPrompt = event;
  notify();
});
window.addEventListener("appinstalled", () => {
  savedPrompt = null;
  notify();
});

export const isInstalledApp = () =>
  window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;

// iPadOS는 PC처럼 "Macintosh"로 알려서 터치 지원 여부로 구분한다.
const isIos = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) || (/macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

export default function InstallBanner() {
  const [prompt, setPrompt] = useState(savedPrompt);
  const [dismissed, setDismissed] = useState(readDismissed);

  useEffect(() => {
    const update = () => setPrompt(savedPrompt);
    listeners.add(update);
    return () => listeners.delete(update);
  }, []);

  if (dismissed || isInstalledApp()) return null;
  const ios = !prompt && isIos();
  if (!prompt && !ios) return null;

  const close = () => {
    try {
      sessionStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // 저장이 막힌 브라우저에서는 이번 화면에서만 닫혀요
    }
    setDismissed(true);
  };

  const install = async () => {
    await prompt.prompt();
    const { outcome } = await prompt.userChoice;
    // 설치 창은 한 번만 쓸 수 있다. 취소하면 이번 방문 동안 배너를 닫는다.
    savedPrompt = null;
    setPrompt(null);
    if (outcome !== "accepted") close();
  };

  return (
    <aside
      aria-label="앱 설치 안내"
      className="flex items-center gap-md border-b border-line bg-brand-subtle px-lg py-sm text-ink"
    >
      <Download size={20} className="shrink-0 text-brand-dark" aria-hidden="true" />
      <p className="min-w-0 flex-1 text-caption">
        {ios ? (
          <>
            아래 <Share size={14} className="inline align-[-2px]" aria-label="공유" /> 버튼을 누르고{" "}
            <strong>홈 화면에 추가</strong>를 고르면 DEOKi 앱으로 쓸 수 있어요
          </>
        ) : (
          <>
            <strong>DEOKi 앱</strong>을 설치하면 홈 화면에서 바로 열 수 있어요
          </>
        )}
      </p>
      {!ios && (
        <button
          type="button"
          onClick={install}
          className="shrink-0 cursor-pointer rounded-lg bg-brand px-md py-xs text-caption font-bold text-on-brand active:bg-brand-border"
        >
          설치
        </button>
      )}
      <button
        type="button"
        aria-label="설치 안내 닫기"
        onClick={close}
        className="shrink-0 cursor-pointer rounded-lg p-xs text-muted active:bg-fill"
      >
        <X size={18} />
      </button>
    </aside>
  );
}
