import { Bell, ChevronLeft, Menu } from "lucide-react";
import { useNavigate } from "react-router-dom";

/*
 * Figma: TopBar (3:44)
 * 왼쪽: 뒤로가기 또는 ☰ 메뉴 · 가운데: 제목 · 오른쪽: 벨(안 읽은 알림 빨간 점, 9개 넘으면 9+)
 */
export default function TopBar({ title, back = false, onBack, onMenu, bell = false, unread = 0, onBell, menuPressed = false }) {
  const navigate = useNavigate();
  return (
    <header className="sticky top-0 z-10 flex h-[56px] shrink-0 items-center justify-between border-b border-line-strong bg-page px-lg">
      <div className="flex size-[32px] items-center justify-center">
        {back && (
          <button type="button" aria-label="뒤로가기" onClick={onBack ?? (() => navigate(-1))} className="text-ink">
            <ChevronLeft size={24} />
          </button>
        )}
        {onMenu && (
          <button
            type="button"
            aria-label="전체 메뉴 열기"
            onClick={onMenu}
            className={`flex size-[32px] items-center justify-center rounded-lg ${menuPressed ? "bg-brand-subtle text-brand" : "text-ink"}`}
          >
            <Menu size={24} />
          </button>
        )}
      </div>
      <h1 className="min-w-0 flex-1 truncate text-center text-title2 font-bold text-ink">{title}</h1>
      <div className="relative flex size-[32px] items-center justify-center">
        {bell && (
          <button type="button" aria-label={`알림 ${unread}개`} onClick={onBell} className="text-ink">
            <Bell size={24} />
            {unread > 0 && (
              <span className="absolute -top-[2px] left-[18px] flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-sos px-xs text-caption font-medium text-white">
                {unread > 9 ? "9+" : unread}
              </span>
            )}
          </button>
        )}
      </div>
    </header>
  );
}
