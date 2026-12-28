import { Bell, ChevronLeft, Menu } from "lucide-react";
import { useNavigate } from "react-router-dom";

import { isSenior, useAuth } from "../../hooks/useAuth.js";

/*
 * Figma: TopBar (3:44)
 * 왼쪽: 뒤로가기 · ☰ 메뉴 · 사람 바꾸기(left) / 가운데: 제목 / 오른쪽: 벨 또는 화면별 버튼(right)
 */
export default function TopBar({ title, back = false, onBack, onMenu, left, right, bell = false }) {
  const navigate = useNavigate();
  const slot = "flex size-[40px] shrink-0 items-center justify-center";
  return (
    <header className="sticky top-0 z-20 flex h-[56px] shrink-0 items-center gap-xs border-b border-line-strong bg-page px-md">
      <div className={slot}>
        {left}
        {back && (
          <IconButton label="뒤로가기" onClick={onBack ?? (() => navigate(-1))}>
            <ChevronLeft size={24} />
          </IconButton>
        )}
        {onMenu && (
          <IconButton label="전체 메뉴 열기" onClick={onMenu}>
            <Menu size={24} />
          </IconButton>
        )}
      </div>
      <h1 className="flex min-w-0 flex-1 justify-center text-center text-title2 font-bold text-ink">
        {typeof title === "string" ? <span className="truncate">{title}</span> : title}
      </h1>
      <div className={slot}>{right ?? (bell && <AlertBell />)}</div>
    </header>
  );
}

export function IconButton({ label, className = "", ...props }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`relative flex size-[40px] cursor-pointer items-center justify-center rounded-lg text-ink active:bg-fill ${className}`}
      {...props}
    />
  );
}

/** 알림 벨. 안 읽은 알림이 있으면 빨간 개수 (9개 넘으면 9+) */
export function AlertBell() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const unread = user?.unread_alerts ?? 0;
  return (
    <IconButton label={`안 읽은 알림 ${unread}개`} onClick={() => navigate(isSenior(user) ? "/alerts" : "/g/alerts")}>
      <Bell size={24} />
      {unread > 0 && (
        <span className="absolute top-0 left-[20px] flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-sos px-xs text-[12px] leading-none font-bold text-white">
          {unread > 9 ? "9+" : unread}
        </span>
      )}
    </IconButton>
  );
}
