import { MessageSquare, Send } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";

import { fetchChat, sendChat } from "../api/chat.js";
import { DeokiFace, SpeakIcon } from "../components/ui/Art.jsx";
import Notice from "../components/ui/Notice.jsx";
import { Dots, Loading } from "../components/ui/States.jsx";
import TopBar from "../components/ui/TopBar.jsx";
import { useAuth } from "../hooks/useAuth.js";
import { useSubject } from "../hooks/useCare.js";
import { useLoad } from "../hooks/useLoad.js";
import { useSpeech } from "../hooks/useSpeech.js";

/*
 * 덕이와 대화 (Figma 01 · 02 A′: 듣는 중 ⇄ 대화 내용).
 * 사용자는 말하기만, 보호자는 말하기와 글자 둘 다. 말하기를 못 쓰는 휴대폰에서는 사용자도 글자로 적어요.
 * 답은 서버가 준 것만 보여줘요. 서버가 없으면 준비 중이라고 알려요.
 */
export default function TalkPage() {
  const { user } = useAuth();
  const { guardian, senior, linkId } = useSubject();
  const history = useLoad(
    useCallback(
      () =>
        fetchChat(linkId).catch((error) => {
          if (error.notReady) return { messages: [] };
          throw error;
        }),
      [linkId],
    ),
  );
  const hello = guardian ? `안녕하세요. ${senior.name}님에 대해 무엇이 궁금하세요?` : `안녕하세요, ${user.name || user.username}님. 무엇이 궁금하세요?`;

  return (
    <div className="flex h-dvh flex-col bg-page">
      <TopBar title="덕이와 대화" back />
      {history.loading ? (
        <Loading />
      ) : (
        <Talk key={linkId} hello={hello} linkId={linkId} guardian={guardian} before={history.data?.messages ?? []} failure={history.error?.message} />
      )}
    </div>
  );
}

function Talk({ hello, linkId, guardian, before, failure = "" }) {
  const { state } = useLocation();
  const [messages, setMessages] = useState(before);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(failure);
  const end = useRef(null);

  const send = async (text) => {
    if (busy) return;
    setBusy(true);
    setError("");
    setMessages((list) => [...list, { message_id: `me-${Date.now()}`, role: "me", text }]);
    try {
      const { reply } = await sendChat(text, linkId);
      setMessages((list) => [...list, { ...reply, role: "deoki" }]);
    } catch (problem) {
      setError(problem.notReady ? "덕이 대답은 아직 준비 중이에요. 서버가 준비되면 대답해 드릴게요." : problem.message);
    }
    setBusy(false);
  };

  const speech = useSpeech(send);
  const { supported, listening, partial, start } = speech;
  const [typing, setTyping] = useState(!supported);

  // 처음 화면에서 [AI와 대화하기]를 눌러 왔으면 바로 듣기 시작해요
  const auto = useRef(Boolean(state?.listen));
  useEffect(() => {
    if (auto.current) {
      auto.current = false;
      start();
    }
  }, [start]);

  useLayoutEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [messages, partial, busy, typing, error]);

  const toTyping = () => {
    speech.cancel();
    setTyping(true);
  };

  return (
    <>
      <main className="flex min-h-0 flex-1 flex-col gap-md overflow-y-auto bg-brand-subtle px-lg py-xl" aria-live="polite">
        <Bubble guardian={guardian}>{hello}</Bubble>
        {messages.map((m) => (
          <Bubble key={m.message_id} mine={m.role === "me"} guardian={guardian}>
            {m.text}
          </Bubble>
        ))}
        {listening && partial && (
          <Bubble mine draft guardian={guardian}>
            {partial}…
          </Bubble>
        )}
        {busy && (
          <Bubble guardian={guardian}>
            <span className="sr-only">덕이가 생각하는 중</span>
            <span className="flex py-sm">
              <Dots />
            </span>
          </Bubble>
        )}
        {(error || speech.error) && <Notice>{error || speech.error}</Notice>}
        <span ref={end} />
      </main>
      <footer className="flex shrink-0 flex-col items-center gap-md border-t border-line bg-page px-lg pt-md pb-safe">
        {typing ? (
          <TypeBar busy={busy} onSend={send} onVoice={supported ? () => setTyping(false) : null} focus={supported} />
        ) : (
          <>
            {guardian && (
              <div className="flex w-full items-center gap-sm">
                <button
                  type="button"
                  onClick={toTyping}
                  className="min-h-[48px] flex-1 cursor-text rounded-full border border-line-strong bg-fill px-lg text-left text-body text-muted"
                >
                  메시지를 입력하세요
                </button>
                <button
                  type="button"
                  aria-label="글자로 적기"
                  onClick={toTyping}
                  className="flex size-[48px] shrink-0 cursor-pointer items-center justify-center rounded-full border-[1.5px] border-brand text-brand active:bg-brand-subtle"
                >
                  <MessageSquare size={22} aria-hidden />
                </button>
              </div>
            )}
            <Voice listening={listening} busy={busy} onStart={start} onStop={speech.stop} />
          </>
        )}
      </footer>
    </>
  );
}

function Bubble({ mine = false, draft = false, guardian, children }) {
  const size = guardian ? "text-[1.0625rem] leading-[1.5rem]" : "text-[1.25rem] leading-[1.625rem]";
  const look = draft ? "border-[1.5px] border-dashed border-brand bg-page text-muted" : mine ? "bg-brand-soft text-brand-dark" : "bg-bar text-ink";
  return (
    <div className={`flex items-start gap-md ${mine ? "justify-end pl-[48px]" : "pr-[8px]"}`}>
      {!mine && <DeokiFace size={26} className="mt-sm" />}
      <p className={`min-w-0 rounded-2xl px-lg py-[10px] break-words whitespace-pre-line ${size} ${mine ? "font-medium" : ""} ${look}`}>{children}</p>
    </div>
  );
}

const BARS = [12, 20, 30, 16, 26, 14, 20, 10];

function Voice({ listening, busy, onStart, onStop }) {
  return (
    <div className="flex flex-col items-center gap-sm pt-xs text-center">
      {listening && (
        <span className="flex h-[32px] items-center gap-[4px]" aria-hidden>
          {BARS.map((height, i) => (
            <span key={i} className="w-[5px] animate-wave rounded-full bg-brand" style={{ height, animationDelay: `${i * 0.11}s` }} />
          ))}
        </span>
      )}
      <button
        type="button"
        disabled={busy}
        aria-label={listening ? "듣고 있어요. 누르면 끝나요" : "눌러서 말하기"}
        onClick={listening ? onStop : onStart}
        className={`flex size-[88px] cursor-pointer items-center justify-center rounded-full disabled:opacity-40 ${
          listening ? "bg-brand text-white shadow-[0_0_0_10px_#e2a56380]" : "border-2 border-brand bg-brand-soft text-brand active:bg-brand-pressed"
        }`}
      >
        <SpeakIcon size={48} />
      </button>
      <p className="mt-sm text-title1 font-bold text-brand-dark">{listening ? "듣고 있어요" : "눌러서 말하기"}</p>
      <p className="text-body text-muted">{listening ? "말씀이 끝나면 덕이가 대답해요" : "말하면 글자로 바뀌어 보여요"}</p>
    </div>
  );
}

function TypeBar({ busy, onSend, onVoice, focus }) {
  const [text, setText] = useState("");
  const submit = (e) => {
    e.preventDefault();
    if (!text.trim() || busy) return;
    onSend(text.trim());
    setText("");
  };
  return (
    <form onSubmit={submit} className="flex w-full items-center gap-sm">
      {onVoice && (
        <button
          type="button"
          aria-label="말하기로 바꾸기"
          onClick={onVoice}
          className="flex size-[48px] shrink-0 cursor-pointer items-center justify-center rounded-full border border-brand bg-brand-soft text-brand"
        >
          <SpeakIcon size={26} />
        </button>
      )}
      <input
        aria-label="덕이에게 보낼 말"
        placeholder="메시지를 입력하세요"
        autoFocus={focus}
        maxLength={300}
        value={text}
        onChange={(e) => setText(e.target.value)}
        className="min-h-[48px] min-w-0 flex-1 rounded-full border-[1.5px] border-line-strong bg-fill px-lg text-body text-ink outline-none placeholder:text-muted focus:border-brand"
      />
      <button
        type="submit"
        aria-label="보내기"
        disabled={!text.trim() || busy}
        className="flex size-[48px] shrink-0 cursor-pointer items-center justify-center rounded-full bg-brand text-white disabled:cursor-default disabled:opacity-40"
      >
        <Send size={22} aria-hidden />
      </button>
    </form>
  );
}
