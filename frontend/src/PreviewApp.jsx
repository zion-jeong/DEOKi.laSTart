import { useState } from "react";
import { MemoryRouter } from "react-router-dom";

import { resetPreview, scene } from "./api/preview.js";
import App from "./App.jsx";
import { AuthProvider } from "./hooks/useAuth.js";

/*
 * 확인용 앱 (npm run build:preview). 서버 없이 예시 데이터로 화면을 확인해요.
 * 오른쪽 "확인" 단추로 사용자 · 보호자와 상황을 바꿔요.
 */
const SCENES = [
  {
    title: "사용자",
    items: [
      ["처음 화면", { role: "senior", sensor: true, links: true, alert: null }, "/home"],
      ["측정기 없이 직접 입력", { role: "senior", sensor: false, links: true, alert: null }, "/home"],
      ["측정기 연결 전 보고서", { role: "senior", sensor: false, links: true, alert: null, manual: false }, "/report/target"],
      ["측정기 연결 직후 (대기 중)", { role: "senior", sensor: true, links: true, alert: null, waiting: true }, "/report/target"],
      ["덕이와 대화", { role: "senior", sensor: true, links: true, alert: null }, "/talk"],
      ["측정기 사용량", { role: "senior", sensor: true, links: true, alert: null }, "/report/usage"],
      ["오늘 일정", { role: "senior", sensor: true, links: true, alert: null }, "/my/schedule"],
      ["설정 (야간 모드 · 글자 크기)", { role: "senior", sensor: true, links: true, alert: null }, "/settings"],
      ["보호자 연결 코드 (3분)", { role: "senior", sensor: true, links: true, alert: null }, "/settings/guardians"],
      ["처음 쓰는 사용자", { role: "senior", sensor: false, links: false, alert: null }, "/home"],
      ["넘어짐 자동 신고 창", { role: "senior", sensor: true, links: true, alert: "fall" }, "/home"],
      ["보호자가 신고를 대신 취소함", { role: "senior", sensor: true, links: true, alert: "guardianCanceled" }, "/sos?event=700"],
      ["저혈당 창", { role: "senior", sensor: true, links: true, alert: "low" }, "/home"],
    ],
  },
  {
    title: "보호자",
    items: [
      ["홈", { role: "guardian", sensor: true, links: true, alert: null }, "/g/home"],
      ["측정기 연결 안 됨", { role: "guardian", sensor: false, links: true, alert: null, manual: false }, "/g/home"],
      ["측정기 연결 안 됨 (보고서)", { role: "guardian", sensor: false, links: true, alert: null, manual: false }, "/g/report/target"],
      ["보고서 (평균 혈당)", { role: "guardian", sensor: true, links: true, alert: null }, "/g/report/average"],
      ["돌봄 (주보호자)", { role: "guardian", sensor: true, links: true, alert: null }, "/g/care/1"],
      ["돌봄 (일반 보호자)", { role: "guardian", sensor: true, links: true, alert: null }, "/g/care/2"],
      ["덕이 일지", { role: "guardian", sensor: true, links: true, alert: null }, "/g/care/1/journal"],
      ["덕이와 대화", { role: "guardian", sensor: true, links: true, alert: null }, "/g/talk"],
      ["측정기 사용량", { role: "guardian", sensor: true, links: true, alert: null }, "/g/report/usage"],
      ["직접 입력한 기록만 있을 때", { role: "guardian", sensor: false, links: true, alert: null }, "/g/home"],
      ["알림 목록", { role: "guardian", sensor: true, links: true, alert: "fall" }, "/g/alerts"],
      ["설정 (야간 모드 · 글자 크기)", { role: "guardian", sensor: true, links: true, alert: null }, "/g/settings"],
      ["넘어짐 119 자동 신고됨", { role: "guardian", sensor: true, links: true, alert: "fall" }, "/g/home"],
      ["신고 상황", { role: "guardian", sensor: true, links: true, alert: "fallPrimary" }, "/g/emergency/113/report"],
      ["응급 119 알림 받음", { role: "guardian", sensor: true, links: true, alert: "sos" }, "/g/emergency/102"],
      ["119에 접수되지 않음", { role: "guardian", sensor: true, links: true, alert: "sosFailed" }, "/g/emergency/102/report"],
      ["사용자가 신고를 취소함", { role: "guardian", sensor: true, links: true, alert: "sosCanceled" }, "/g/emergency/102"],
      ["다른 보호자가 신고를 취소함", { role: "guardian", sensor: true, links: true, alert: "sosCanceledOther" }, "/g/emergency/102"],
      ["다른 보호자가 119 신고함", { role: "guardian", sensor: true, links: true, alert: "sos119" }, "/g/emergency/102"],
      ["연결 코드 입력", { role: "guardian", sensor: true, links: false, alert: null }, "/link"],
      ["연결 전", { role: "guardian", sensor: true, links: false, alert: null }, "/g/home"],
    ],
  },
  {
    title: "로그인 전",
    items: [
      ["소개", { role: null, alert: null }, "/intro"],
      ["시작 화면", { role: null, sensor: true, links: true, alert: null }, "/start"],
    ],
  },
];

export default function PreviewApp() {
  const [view, setView] = useState({ key: 0, path: "/intro" });
  const [open, setOpen] = useState(true);

  const show = (change, path) => {
    resetPreview(change);
    setView({ key: view.key + 1, path });
    setOpen(false);
  };

  return (
    <>
      <MemoryRouter key={view.key} initialEntries={[view.path]}>
        <AuthProvider>
          <App />
        </AuthProvider>
      </MemoryRouter>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed top-[46%] right-0 z-[60] w-[22px] cursor-pointer rounded-l-lg bg-[#1f2937b3] py-[10px] text-center text-[12px] leading-[15px] font-bold text-white print:hidden"
      >
        확<br />인
      </button>
      {open && (
        <div className="fixed inset-0 z-[70] mx-auto flex max-w-[448px] items-end bg-dim print:hidden" onClick={() => setOpen(false)}>
          <div
            role="dialog"
            aria-label="확인할 화면 고르기"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90dvh] w-full overflow-y-auto rounded-t-3xl bg-page px-xl pt-xl pb-safe"
          >
            <h2 className="text-title1 font-bold text-ink">확인할 화면 고르기</h2>
            <p className="mt-xs text-sub text-muted">
              예시 데이터로 움직이는 확인용 앱이에요. 오른쪽 ‘확인’ 단추로 언제든 다시 열어요. 로그인은 아이디 user 또는 guardian,
              비밀번호는 아무거나 돼요.
            </p>
            {SCENES.map(({ title, items }) => (
              <section key={title} className="mt-lg">
                <h3 className="mb-sm text-sub font-bold text-brand-dark">{title}</h3>
                <div className="flex flex-wrap gap-sm">
                  {items.map(([label, change, path]) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => show(change, path)}
                      className="min-h-[44px] cursor-pointer rounded-full bg-fill px-lg text-body font-medium text-ink active:bg-line"
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </section>
            ))}
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="mt-lg w-full cursor-pointer py-md text-title2 font-medium text-muted"
            >
              {scene.role ? "닫기" : "소개부터 보기"}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
