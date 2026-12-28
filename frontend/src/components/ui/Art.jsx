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
      className="flex shrink-0 items-center justify-center rounded-full bg-[#edf1f5]"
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
