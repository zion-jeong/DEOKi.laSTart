import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ChevronDown, ChevronUp, LogOut, Menu, X } from "lucide-react";

/*
 * Figma: Drawer/전체 메뉴 (138:1474)
 * 300px 왼쪽 서랍 · 맨 위 프로필 카드 · 메인 메뉴 줄 (지금 있는 곳은 파란 글씨, 펼쳐져 있음)
 * 서브메뉴는 연회색 바탕, 왼쪽 36px 들여쓰기
 */
export default function Drawer({ open, onClose, items, profile, onLogout }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const current = items.find((m) => pathname === m.to || pathname.startsWith(m.to + "/"))?.to;
  const [expanded, setExpanded] = useState(current);
  const [wasOpen, setWasOpen] = useState(open);
  // 열 때마다 지금 있는 메뉴를 펼쳐 둬요
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setExpanded(current);
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const go = (to) => {
    onClose();
    navigate(to);
  };

  return (
    <div
      className={`fixed inset-0 z-30 mx-auto max-w-[448px] ${open ? "" : "pointer-events-none"}`}
      aria-hidden={!open}
      inert={!open}
    >
      <div
        className={`absolute inset-0 bg-dim transition-opacity duration-200 ${open ? "opacity-100" : "opacity-0"}`}
        onClick={onClose}
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="전체 메뉴"
        className={`absolute top-0 left-0 flex h-full w-[300px] flex-col overflow-y-auto bg-page transition-transform duration-200 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-[56px] shrink-0 items-center justify-between border-b border-line px-lg">
          <span className="flex size-[32px] items-center justify-center rounded-lg bg-brand-subtle text-brand">
            <Menu size={24} />
          </span>
          <button type="button" aria-label="닫기" onClick={onClose} className="text-ink">
            <X size={24} />
          </button>
        </div>

        {/* Card/내 정보 */}
        <div className="border-b border-line bg-subtle p-lg">
          <div className="flex items-center gap-lg rounded-2xl bg-page p-lg">
            <span className="flex size-[56px] shrink-0 items-center justify-center rounded-full bg-brand-subtle text-title1">
              {profile.emoji}
            </span>
            <span className="flex min-w-0 flex-col gap-xs">
              <span className="truncate text-title2 font-bold text-ink">{profile.name}</span>
              <span className="truncate text-caption text-muted">{profile.sub}</span>
            </span>
          </div>
        </div>

        <nav>
          {items.map((m) => {
            const isCurrent = m.to === current;
            const isOpen = expanded === m.to;
            const Arrow = isOpen ? ChevronUp : ChevronDown;
            return (
              <div key={m.to} className="border-b border-line">
                <button
                  type="button"
                  aria-expanded={m.children ? isOpen : undefined}
                  onClick={() => (m.children ? setExpanded(isOpen ? null : m.to) : go(m.to))}
                  className="flex w-full items-center justify-between px-xl py-lg text-left"
                >
                  <span className={`text-title2 font-bold ${isCurrent ? "text-brand" : "text-ink"}`}>{m.label}</span>
                  {m.children && <Arrow size={24} className={isOpen ? "text-brand" : "text-muted"} />}
                </button>
                {m.children && isOpen && (
                  <ul className="border-t border-line-strong bg-subtle py-sm pr-xl pl-[36px]">
                    {m.children.map((c) => (
                      <li key={c.to}>
                        <button
                          type="button"
                          onClick={() => go(c.to)}
                          className={`w-full py-md text-left text-body ${pathname === c.to ? "font-bold text-brand" : "text-muted"}`}
                        >
                          {c.label}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={onLogout}
          className="mt-auto flex items-center gap-sm px-xl py-xl text-body text-muted"
        >
          <LogOut size={20} /> 로그아웃
        </button>
      </aside>
    </div>
  );
}
