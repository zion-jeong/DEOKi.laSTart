/*
 * 카카오 우편번호 서비스 (키 없이 무료, https://postcode.map.kakao.com/guide)
 * 주소를 찾는 동안에만 불러와요. 찾은 글자는 카카오로 가고, 고른 주소는 우리 서버에만 저장해요.
 * 카카오 로고를 가리거나 스크립트를 고치면 안 돼요.
 */
const SRC = "https://t1.kakaocdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js";
const WAIT_MS = 10 * 1000;
let loading = null;

/** → kakao.Postcode. 인터넷이 끊겼거나 막혀 있으면 오류를 던져요 (다음에 다시 불러요) */
export function loadPostcode() {
  if (window.kakao?.Postcode) return Promise.resolve(window.kakao.Postcode);
  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    const fail = () => {
      clearTimeout(timer);
      script.remove();
      loading = null;
      reject(new Error("주소 찾기를 불러오지 못했어요"));
    };
    const timer = setTimeout(fail, WAIT_MS);
    script.src = SRC;
    script.async = true;
    script.onerror = fail;
    script.onload = () => {
      if (!window.kakao?.Postcode) return fail();
      clearTimeout(timer);
      return resolve(window.kakao.Postcode);
    };
    document.head.append(script);
  });
  return loading;
}

/** 카카오가 준 값 → { postcode, road }. 도로명주소 뒤에 동과 건물 이름을 붙여요 (찾아가기 쉽게) */
export function toAddress({ zonecode, roadAddress, autoRoadAddress, address, bname, buildingName }) {
  const road = roadAddress || autoRoadAddress;
  const extra = [bname, buildingName].filter(Boolean).join(", ");
  return { postcode: zonecode, road: road ? `${road}${extra ? ` (${extra})` : ""}` : address };
}
