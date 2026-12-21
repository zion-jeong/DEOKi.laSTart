import { Link, useLocation } from "react-router-dom";
import { CAREGIVER_DRAWER, SENIOR_DRAWER, titleFor } from "../components/ui/menus.js";

// 보호자 화면: 준비 중, 직접 요청 전까지 수정 금지
const PENDING_MESSAGE = {
  "/settings/guardians": "준비 중인 화면이에요. 보호자 연결 기능은 서버가 준비되면 열려요.",
  "/g/settings/link": "준비 중인 화면이에요. 보호자 연결 기능은 서버가 준비되면 열려요.",
};

/** 아직 만들지 않은 화면 자리. 탭 첫 화면이면 그 아래 메뉴 목록을 보여줘요. */
export default function PlaceholderPage() {
  const { pathname } = useLocation();
  const section = [...SENIOR_DRAWER, ...CAREGIVER_DRAWER].find((m) => m.to === pathname);

  return (
    <main className="flex flex-col gap-lg px-lg pt-lg pb-lg">
      {section?.children ? (
        <ul className="overflow-hidden rounded-2xl border border-line">
          {section.children.map((c) => (
            <li key={c.to} className="border-b border-line last:border-b-0">
              <Link
                to={c.to}
                className="flex items-center justify-between px-xl py-lg text-body font-medium text-ink active:bg-fill"
              >
                {c.label}
                <span className="text-ink-disabled">›</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex flex-col items-center gap-sm rounded-2xl bg-subtle px-xl py-3xl text-center">
          <p className="text-title2 font-bold text-ink">
            {titleFor(pathname) || (pathname === "/survey" ? "건강 설문" : "준비 중")}
          </p>
          {/* 보호자 화면: 준비 중, 직접 요청 전까지 수정 금지 */}
          <p className="text-body text-muted">{PENDING_MESSAGE[pathname] ?? "다음에 만들 화면이에요"}</p>
        </div>
      )}
    </main>
  );
}
