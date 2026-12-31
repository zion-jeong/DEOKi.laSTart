import { ChevronRight, Lock } from "lucide-react";
import { Link } from "react-router-dom";

import { DeokiFace } from "./Art.jsx";

/* 설정 · 내 정보 · 기기 화면이 같이 쓰는 줄과 카드 */

export function Section({ title, children, icon }) {
  return (
    <section className="flex flex-col">
      {title && (
        <h2 className="flex items-center gap-sm px-xs pb-xs text-caption font-medium text-muted">
          {icon}
          {title}
        </h2>
      )}
      {children}
    </section>
  );
}

const ROW = "flex min-h-[57px] w-full items-center gap-md border-b border-line px-xs py-sm text-left";

/** 이름 · 값 한 줄. to나 onClick이 있으면 누를 수 있고 오른쪽에 › 가 보여요. dim은 볼 수만 있는 줄 (일반 보호자) */
export function Row({ label, desc, children, to, onClick, muted = false, dim = false }) {
  const body = (
    <>
      <span className={`flex flex-col ${children ? "shrink-0" : "min-w-0"} grow`}>
        <span className={`text-body font-medium ${dim ? "text-ink-disabled" : muted ? "text-muted" : "text-ink"}`}>{label}</span>
        {desc && <span className={`text-caption ${dim ? "text-ink-disabled" : "text-muted"}`}>{desc}</span>}
      </span>
      {children && <span className={`flex min-w-0 items-center justify-end text-right text-body font-medium ${dim ? "text-ink-disabled" : "text-muted"}`}>{children}</span>}
      {(to || onClick) && <ChevronRight size={20} className="shrink-0 text-ink" aria-hidden />}
    </>
  );
  if (to) {
    return (
      <Link to={to} className={`${ROW} active:bg-fill`}>
        {body}
      </Link>
    );
  }
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={`${ROW} cursor-pointer active:bg-fill`}>
        {body}
      </button>
    );
  }
  return <div className={ROW}>{body}</div>;
}

/** 이름 왼쪽(회색) · 값 오른쪽(굵게) 줄 */
export function Fact({ label, children }) {
  return (
    <div className="flex items-baseline justify-between gap-md">
      <dt className="shrink-0 text-body text-muted">{label}</dt>
      <dd className="min-w-0 text-right text-body font-medium text-ink">{children}</dd>
    </div>
  );
}

/** 테두리 있는 카드 줄 (도움말 · 측정기 고르기 · 리포트) */
export function CardRow({ icon: Icon, title, desc, to, onClick }) {
  const className =
    "flex min-h-[56px] w-full cursor-pointer items-center gap-md rounded-2xl border border-line bg-page p-md text-left active:bg-subtle";
  const body = (
    <>
      {Icon && (
        <span className="flex size-[44px] shrink-0 items-center justify-center rounded-xl bg-brand-subtle text-brand-dark">
          <Icon size={24} aria-hidden />
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-title2 font-bold text-ink">{title}</span>
        {desc && <span className="text-sub text-muted">{desc}</span>}
      </span>
      <ChevronRight size={20} className="shrink-0 text-ink" aria-hidden />
    </>
  );
  return to ? (
    <Link to={to} className={className}>
      {body}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={className}>
      {body}
    </button>
  );
}

const DOT = { danger: "bg-glucose-very-high", warn: "bg-warn", ok: "bg-ok", none: "bg-ink-disabled" };
export const statusDot = (status) => DOT[status] ?? DOT.none;

const RING = {
  danger: "border-[3px] border-sos",
  warn: "border-[3px] border-warn",
  ok: "border-[3px] border-ok-text",
  none: "border-2 border-line-strong",
};

/** 상태 색 테두리를 두른 얼굴 동그라미 (보호자 홈 · 돌봄) */
export function Face({ name, status, size = 52 }) {
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-full p-[3px] ${RING[status] ?? RING.none}`}
      style={{ width: size, height: size }}
      aria-hidden
    >
      <span
        className="flex size-full items-center justify-center rounded-full bg-cream font-bold text-brand-dark"
        style={{ fontSize: size * 0.36 }}
      >
        {name.slice(0, 1)}
      </span>
    </span>
  );
}

/** 보호자 프로필 (덕이 얼굴) */
export function DeokiProfile({ size = 56 }) {
  return (
    <span className="flex shrink-0 items-center justify-center rounded-full bg-cream" style={{ width: size, height: size }} aria-hidden>
      <DeokiFace size={size * 0.68} />
    </span>
  );
}

/** 테두리 카드. title을 주면 카드 위에 제목이 붙어요 */
export function Card({ title, right, children, className = "" }) {
  return (
    <section className={`flex flex-col rounded-2xl border border-card-line bg-page p-lg ${className}`}>
      {title && (
        <div className="mb-md flex items-baseline justify-between gap-md">
          <h2 className="text-body font-bold text-ink">{title}</h2>
          {right}
        </div>
      )}
      {children}
    </section>
  );
}

/** 카드 안 메뉴 한 줄. note는 화살표 옆 회색 글 (예: 읽기만, 1.0.0). to나 onClick이 없으면 보기만 하는 줄, locked면 권한이 없어 못 누르는 줄 */
export function MenuRow({ label, to, onClick, note, muted = false, arrow = true, locked = false }) {
  if (locked) {
    return (
      <div aria-disabled="true" className="flex min-h-[52px] items-center gap-xs py-sm text-ink-disabled">
        <span className="min-w-0 flex-1 text-body font-medium">{label}</span>
        <span className="shrink-0 text-caption">{note}</span>
        <Lock size={18} className="shrink-0" aria-hidden />
      </div>
    );
  }
  const className = "flex min-h-[52px] w-full cursor-pointer items-center gap-xs py-sm text-left active:bg-subtle";
  const body = (
    <>
      <span className={`min-w-0 flex-1 text-body font-medium ${muted ? "text-muted" : "text-ink"}`}>{label}</span>
      {note && <span className="shrink-0 text-caption text-muted">{note}</span>}
      {arrow && (to || onClick) && <ChevronRight size={18} className="shrink-0 text-muted" aria-hidden />}
    </>
  );
  if (to) {
    return (
      <Link to={to} className={className}>
        {body}
      </Link>
    );
  }
  if (!onClick) return <div className={className.replace("cursor-pointer", "")}>{body}</div>;
  return (
    <button type="button" onClick={onClick} className={className}>
      {body}
    </button>
  );
}

/** 이름 첫 글자 동그라미. status가 있으면 오른쪽 아래에 상태 점 */
export function Avatar({ name, status, size = 44, active = false, plain = false }) {
  return (
    <span
      className={`relative flex shrink-0 items-center justify-center rounded-full text-title2 font-bold ${
        active ? "bg-brand text-on-brand" : plain ? "bg-page text-ink" : "bg-brand-subtle text-brand-dark"
      }`}
      style={{ width: size, height: size }}
      aria-hidden
    >
      {name.slice(0, 1)}
      {status && (
        <span className={`absolute -right-[3px] -bottom-[2px] size-[14px] rounded-full border-2 border-page ${statusDot(status)}`} />
      )}
    </span>
  );
}

/** 연결됨(초록 점) · 연결 안 됨(회색 점) */
export function Connected({ on }) {
  return (
    <span className={`flex items-center gap-xs font-medium ${on ? "text-ok-text" : "text-muted"}`}>
      <span className={`size-[8px] rounded-full ${on ? "bg-ok-text" : "bg-ink-disabled"}`} aria-hidden />
      {on ? "연결됨" : "연결 안 됨"}
    </span>
  );
}
