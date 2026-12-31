import { useEffect, useRef, useState } from "react";
import { Search } from "lucide-react";

import { loadPostcode, toAddress } from "../../api/postcode.js";
import Button, { TextButton } from "./Button.jsx";
import Notice from "./Notice.jsx";
import TextField from "./TextField.jsx";

/*
 * 주소 두 칸 (Figma 01 A′: 주소 입력). address는 { postcode, road, detail } | null. 응급일 때 119에 위치로 알려 주려고 받아요
 * 주소를 누르면 그 자리에 카카오 주소 찾기가 열려요 (휴대폰은 창을 띄우지 않고 페이지에 끼워 넣는 방식을 카카오가 권해요).
 * 주소 찾기를 못 불러오면 직접 적어요.
 */
export default function AddressFields({ address, onChange }) {
  const { postcode = "", road = "", detail = "" } = address ?? {};
  const [finding, setFinding] = useState(false);
  const [typing, setTyping] = useState(false);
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
          aria-expanded={finding}
          onClick={() => setFinding(!finding)}
          inputClassName="min-h-[50px] cursor-pointer py-sm"
          hint={postcode ? { tone: "info", text: `우편번호 ${postcode}` } : null}
        >
          {road || <span className="text-ink-disabled">눌러서 주소 찾기</span>}
        </TextField>
      )}
      {finding && (
        <Finder
          onPick={(found) => {
            set({ ...found, detail: "" });
            setFinding(false);
          }}
          onFail={() => {
            setFinding(false);
            setTyping(true);
          }}
          onClose={() => setFinding(false)}
        />
      )}
      <TextField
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

function KakaoFinder({ onPick, onFail, onClose }) {
  const box = useRef(null);
  const [height, setHeight] = useState(460);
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
          onresize: (size) => alive && setHeight(Math.max(460, size.height)),
        }).embed(target);
      },
      () => alive && handlers.current.onFail(),
    );
    return () => {
      alive = false;
      target.replaceChildren();
    };
  }, []);
  return (
    <section aria-label="주소 찾기" className="flex flex-col gap-xs">
      <div ref={box} className="w-full overflow-hidden rounded-xl border border-line bg-white" style={{ height }} />
      <TextButton className="self-center" onClick={onClose}>
        닫기
      </TextButton>
    </section>
  );
}

const SAMPLES = [
  { zonecode: "03992", roadAddress: "서울 마포구 월드컵로 12", bname: "서교동" },
  { zonecode: "04524", roadAddress: "서울 중구 세종대로 110", bname: "태평로1가", buildingName: "서울특별시청" },
];

/** 확인용 앱은 바깥 스크립트가 막혀 있어서 예시 주소를 고르는 화면으로 대신해요 */
function SampleFinder({ onPick, onClose }) {
  return (
    <section aria-label="주소 찾기" className="flex flex-col gap-sm rounded-xl border border-line p-md">
      <p className="text-sub text-muted">확인용 예시예요. 진짜 앱에서는 여기에 카카오 주소 찾기가 열려요.</p>
      {SAMPLES.map((data) => (
        <Button key={data.zonecode} variant="plain" size="md" onClick={() => onPick(toAddress(data))}>
          {data.roadAddress}
        </Button>
      ))}
      <TextButton className="self-center" onClick={onClose}>
        닫기
      </TextButton>
    </section>
  );
}

const Finder = import.meta.env.MODE === "preview" ? SampleFinder : KakaoFinder;
