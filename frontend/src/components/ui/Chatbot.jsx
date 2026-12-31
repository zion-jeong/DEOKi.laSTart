import { useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";

import { DeokiFace } from "./Art.jsx";

const PLACE = "fixed inset-x-0 z-10 mx-auto flex max-w-[448px] justify-start px-lg pointer-events-none print:hidden";

/** 보호자 탭 화면 왼쪽 아래 덕이 (Figma: Chatbot/덕이). 누르면 덕이와 대화해요 */
export default function Chatbot() {
  const navigate = useNavigate();
  return (
    <div className={`${PLACE} bottom-[96px]`}>
      <button
        type="button"
        aria-label="덕이와 대화하기"
        onClick={() => navigate("/g/talk")}
        className="pointer-events-auto flex size-[56px] cursor-pointer items-center justify-center rounded-full border-2 border-brand bg-page shadow-[0_2px_8px_#00000033] active:bg-brand-subtle"
      >
        <DeokiFace size={28} />
      </button>
    </div>
  );
}

/** 덕이 위에 뜨는 말풍선 (보호자 보고서의 덕이 한마디). 누르면 닫혀요 */
export function ChatBubble({ children }) {
  const [open, setOpen] = useState(true);
  if (!open) return null;
  return (
    <>
      {/* 끝까지 내리면 말풍선에 가린 내용도 보이게 비워 두는 자리 */}
      <div className="h-[56px] shrink-0" aria-hidden />
      {createPortal(
        <div className={`${PLACE} bottom-[160px]`}>
          <button
            type="button"
            title="눌러서 닫기"
            onClick={() => setOpen(false)}
            className="pointer-events-auto max-w-[300px] cursor-pointer rounded-2xl rounded-bl-[4px] border-[1.5px] border-brand bg-page px-lg py-md text-left text-sub font-medium text-ink shadow-[0_4px_12px_#00000026]"
          >
            {children}
          </button>
        </div>,
        document.body,
      )}
    </>
  );
}
