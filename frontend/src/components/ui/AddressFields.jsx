import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Search, X } from "lucide-react";

import { loadPostcode, toAddress } from "../../api/postcode.js";
import { useEscape } from "./BottomSheet.jsx";
import Notice from "./Notice.jsx";
import TextField from "./TextField.jsx";

/*
 * 주소 두 칸 (Figma 01 A′: 주소 입력). address는 { postcode, road, detail } | null. 응급일 때 119에 위치로 알려 주려고 받아요
 * 주소를 누르면 주소 찾기 판이 열리고, 고르면 도로명주소와 우편번호가 채워져요. 동 · 호수만 직접 적어요.
 * 주소 찾기를 못 불러오면 직접 적어요.
 */
export default function AddressFields({ address, onChange }) {
  const { postcode = "", road = "", detail = "" } = address ?? {};
  const [finding, setFinding] = useState(false);
  const [typing, setTyping] = useState(false);
  const detailField = useRef(null);
  const set = (part) => onChange({ postcode, road, detail, ...part });
  return (
    <>
      {typing ? (
        <>
          <Notice>주소 찾기를 열지 못했어요. 주소를 직접 적어 주세요.</Notice>
          <TextField
            label="주소"
            placeholder="예) 서울시 마포구 월드컵로 12"
            autoComplete="street-address"
            maxLength={100}
            value={road}
            onChange={(e) => set({ postcode: "", road: e.target.value })}
          />
        </>
      ) : (
        <TextField
          as="button"
          type="button"
          label="주소"
          icon={Search}
          aria-haspopup="dialog"
          onClick={() => setFinding(true)}
          inputClassName="min-h-[50px] cursor-pointer py-sm"
        >
          {road ? `${road}${postcode ? ` (${postcode})` : ""}` : <span className="text-ink-disabled">눌러서 주소 찾기</span>}
        </TextField>
      )}
      {finding && (
        <Finder
          onPick={(found) => {
            set({ ...found, detail: "" });
            setFinding(false);
            detailField.current?.focus();
          }}
          onFail={() => {
            setFinding(false);
            setTyping(true);
          }}
          onClose={() => setFinding(false)}
        />
      )}
      <TextField
        ref={detailField}
        label="상세 주소"
        placeholder="동 · 호수"
        autoComplete="address-line2"
        maxLength={50}
        value={detail}
        onChange={(e) => set({ detail: e.target.value })}
      />
    </>
  );
}

/*
 * 주소 찾기 판 (Figma: 주소 찾기 949:15364). 아이폰은 고정된 창 안에서 카카오 화면이 잘 안 밀려서,
 * 뒤만 어둡게 고정하고 판은 문서 맨 위에 길게 놓아 화면 전체가 밀리게 해요.
 */
function Finder({ onPick, onFail, onClose }) {
  const close = useRef(null);
  useEscape(true, onClose);
  useEffect(() => {
    const before = window.scrollY;
    window.scrollTo(0, 0);
    close.current.focus({ preventScroll: true });
    return () => window.scrollTo(0, before);
  }, []);
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="주소 찾기">
      <div className="fixed inset-0 z-40 bg-dim" onClick={onClose} />
      <div className="absolute inset-x-0 top-[48px] z-40 mx-auto flex min-h-[calc(100dvh-48px)] max-w-[448px] flex-col gap-md rounded-t-[20px] bg-page px-lg pt-md pb-safe">
        <div className="flex items-center justify-between">
          <h2 className="text-title1 font-bold text-brand-dark">주소 찾기</h2>
          <button ref={close} type="button" aria-label="닫기" onClick={onClose} className="-mr-md flex size-[48px] cursor-pointer items-center justify-center text-ink">
            <X size={24} aria-hidden />
          </button>
        </div>
        <Results onPick={onPick} onFail={onFail} />
        <p className="text-sub text-muted">고른 주소 자동 입력 · 동 · 호수는 직접 입력</p>
      </div>
    </div>,
    document.body,
  );
}

/** 카카오 화면 그대로 (검색 칸도 카카오 것이에요) */
function KakaoResults({ onPick, onFail }) {
  const box = useRef(null);
  const [height, setHeight] = useState(0);
  const handlers = useRef({ onPick, onFail });
  useEffect(() => {
    handlers.current = { onPick, onFail };
  });
  useEffect(() => {
    const target = box.current;
    let alive = true;
    loadPostcode().then(
      (Postcode) => {
        if (!alive) return;
        new Postcode({
          width: "100%",
          height: "100%",
          oncomplete: (data) => alive && handlers.current.onPick(toAddress(data)),
          onresize: (size) => alive && setHeight(size.height),
        }).embed(target);
      },
      () => alive && handlers.current.onFail(),
    );
    return () => {
      alive = false;
      target.replaceChildren();
    };
  }, []);
  return <div ref={box} className="w-full overflow-hidden rounded-xl border border-line bg-white" style={{ height: `max(calc(100dvh - 180px), ${height}px)` }} />;
}

const SAMPLES = [
  { zonecode: "03932", roadAddress: "서울 마포구 월드컵로 12" },
  { zonecode: "04524", roadAddress: "서울 중구 세종대로 110" },
];

/** 확인용 앱은 바깥 스크립트가 막혀 있어서 예시 주소를 고르는 화면으로 대신해요 */
function SampleResults({ onPick }) {
  return (
    <div className="flex flex-1 flex-col rounded-xl border border-dashed border-line-strong bg-subtle">
      <p className="p-lg text-center text-sub text-muted">확인용 예시예요. 진짜 앱에서는 이 자리에 카카오 주소 검색 화면이 나와요.</p>
      {SAMPLES.map((data) => (
        <button
          key={data.zonecode}
          type="button"
          onClick={() => onPick(toAddress(data))}
          className="flex cursor-pointer flex-col border-b border-line p-lg text-left active:bg-fill"
        >
          <span className="text-caption text-brand-dark">{data.zonecode}</span>
          <span className="text-body font-bold text-ink">{data.roadAddress}</span>
        </button>
      ))}
    </div>
  );
}

const Results = import.meta.env.MODE === "preview" ? SampleResults : KakaoResults;
