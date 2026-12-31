import { useCallback, useEffect, useRef, useState } from "react";

const Recognition = globalThis.SpeechRecognition ?? globalThis.webkitSpeechRecognition;
const FAIL = {
  "not-allowed": "마이크를 쓸 수 없어요. 휴대폰 설정에서 마이크를 허용해 주세요.",
  "service-not-allowed": "마이크를 쓸 수 없어요. 휴대폰 설정에서 마이크를 허용해 주세요.",
  "no-speech": "말소리가 들리지 않았어요. 다시 눌러 말해 주세요.",
  network: "인터넷 연결을 확인하고 다시 눌러 주세요.",
};

/**
 * 말을 글자로 바꾸기 (브라우저 기능). onDone(글자)은 말이 끝났을 때 한 번 불러요.
 * 소리를 글자로 바꾸는 일은 브라우저가 해요 (크롬은 구글, 사파리는 애플). 우리는 소리를 저장하지 않아요.
 */
export function useSpeech(onDone) {
  const [listening, setListening] = useState(false);
  const [partial, setPartial] = useState("");
  const [error, setError] = useState("");
  const now = useRef(null);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => () => now.current?.abort(), []);

  const start = useCallback(() => {
    if (!Recognition || now.current) return;
    const rec = new Recognition();
    let text = "";
    let failed = false;
    rec.lang = "ko-KR";
    rec.interimResults = true;
    rec.onresult = (e) => {
      text = [...e.results].map((r) => r[0].transcript).join("");
      setPartial(text);
    };
    rec.onerror = (e) => {
      failed = true;
      if (e.error !== "aborted") setError(FAIL[e.error] ?? "말을 알아듣지 못했어요. 다시 눌러 말해 주세요.");
    };
    rec.onend = () => {
      now.current = null;
      setListening(false);
      setPartial("");
      if (!failed && text.trim()) done.current(text.trim());
    };
    now.current = rec;
    setError("");
    setPartial("");
    setListening(true);
    try {
      rec.start();
    } catch {
      now.current = null;
      setListening(false);
      setError("마이크를 켜지 못했어요. 다시 눌러 주세요.");
    }
  }, []);

  /** 여기까지 들은 말로 끝내기 */
  const stop = useCallback(() => now.current?.stop(), []);
  /** 듣던 말을 버리기 */
  const cancel = useCallback(() => now.current?.abort(), []);

  return { supported: Boolean(Recognition), listening, partial, error, start, stop, cancel };
}
