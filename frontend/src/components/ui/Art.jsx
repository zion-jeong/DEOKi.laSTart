/* 덕이 그림 (public/icons). 화면에서는 이모지 대신 이 그림을 써요. */
const src = (name) => `${import.meta.env.BASE_URL}icons/${name}`;

/** 덕이 얼굴. size는 폭(px) */
export function DeokiFace({ size = 24, className = "" }) {
  return <img src={src("deoki-face.webp")} alt="" width={size} className={`h-auto shrink-0 ${className}`} />;
}

/** 사용자 사진 자리 (회색 덕이 실루엣) */
export function Silhouette({ size = 56 }) {
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-full bg-avatar"
      style={{ width: size, height: size }}
    >
      <img src={src("deoki-silhouette.webp")} alt="" className="size-full" />
    </span>
  );
}

/** DEOKi AI 로고. spin이면 금색 원은 그대로 두고 얼굴만 동전처럼 돌아요 */
export function DeokiLogo({ spin = false }) {
  return (
    <div className="flex flex-col items-center gap-2xl">
      <div className="relative flex size-[182px] items-center justify-center [perspective:600px]">
        <img src={src("deoki-ring.webp")} alt="" className="absolute inset-0 size-full" />
        <DeokiFace size={124} className={spin ? "animate-coin" : ""} />
      </div>
      <img src={src("deoki-word.webp")} alt="DEOKi AI" className="w-[268px]" />
    </div>
  );
}

export function IntroArt({ index }) {
  return <img src={src(`intro-${index + 1}.webp`)} alt="" className="size-[250px]" />;
}

/** 말하는 사람 옆얼굴 (Figma: Icon/말하기). 덕이와 대화하기에만 써요 */
export function SpeakIcon({ size = 24 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M5.8 10C5.8 4.8 7.8 1 11 1C13.6 1.2 15.4 3 15.8 6C15.9 6.8 15.7 7.4 15.9 7.9L17.8 11C18 11.4 17.7 11.8 17.2 11.8L16.1 11.9L16.3 13.2C16.8 13.3 17 13.7 16.8 14L15.2 14.8L16.8 15.6C17 16 16.7 16.5 16.1 16.7C16.4 17.4 16.4 18.2 15.8 18.8C15.2 19.4 14.2 19.6 13 19.6L12 19.8V23M19.6 12.6L21.6 11.6M20 14.8H22.8M19.6 17L21.6 18" />
    </svg>
  );
}
