import { careBase } from "./care.js";
import { request } from "./client.js";

/*
 * 지금 쓰는 혈당측정기(CGM 센서) 정보.
 * { sensor_name: "케어센스 에어", serial_no: "DA22F0E7553960EC", connected_on: "2026-12-22",
 *   wear_days: 15, connected: true, last_received_at: "2026-12-22T12:40:02+00:00" }
 * 연결한 측정기가 없으면 null.
 * 받은 값은 화면 메모리에만 두고 브라우저에 저장하지 않아요.
 * linkId가 있으면 보호자가 돌보는 분의 측정기 [서버 준비 필요]
 */
export const fetchSensor = (linkId) => request(`${careBase(linkId)}/cgm/sensor/`);

/**
 * 연동된 측정기를 등록해요 (있으면 새 측정기로 바꿔요). 일련번호는 서버가 측정기 데이터에서 받아요.
 * 연동이 안 돼 있으면 409 오류가 나요 → SENSOR_CONNECT_URL로 보내 연동부터 해요.
 */
export const registerSensor = () => request("/api/cgm/sensor/", { method: "POST" });

/** [서버 준비 필요] 붙인 날 바꾸기 ("2026-12-08"). 바뀐 측정기 정보를 돌려받아요 */
export const updateSensorStart = (connectedOn, linkId) =>
  request(`${careBase(linkId)}/cgm/sensor/`, { method: "PATCH", body: { connected_on: connectedOn } });

/** 사용 기간(일) 바꾸기. 바뀐 측정기 정보를 돌려받아요 */
export const updateSensorWearDays = (wearDays) =>
  request("/api/cgm/sensor/", { method: "PATCH", body: { wear_days: wearDays } });

// 측정기 연동 시작 주소 (시연: 덱스콤 샌드박스 로그인). 연동을 마치면 서버가 앱 화면으로 돌려보내요
export const SENSOR_CONNECT_URL = "/api/cgm/dexcom/connect/";
