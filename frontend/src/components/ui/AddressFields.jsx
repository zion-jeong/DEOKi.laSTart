import TextField from "./TextField.jsx";

/* 주소 두 칸 (Figma 01 A′: 주소 입력). address는 { road, detail } | null. 응급일 때 119에 위치로 알려 주려고 받아요 */
export default function AddressFields({ address, onChange }) {
  const { road = "", detail = "" } = address ?? {};
  const set = (part) => onChange({ road, detail, ...part });
  return (
    <>
      <TextField
        label="주소"
        placeholder="예) 서울시 마포구 월드컵로 12"
        autoComplete="street-address"
        maxLength={100}
        value={road}
        onChange={(e) => set({ road: e.target.value })}
      />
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
