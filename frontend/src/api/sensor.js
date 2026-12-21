import { request } from "./client.js";

/*
 * 지금 쓰는 혈당측정기(CGM 센서) 정보.
 * { name: "케어센스 에어", attached_on: "2026-12-08", wear_days: 15, connected: true }
 * 연결한 측정기가 없으면 null.
 * 받은 값은 화면 메모리에만 두고 브라우저에 저장하지 않아요.
 */
export const fetchSensor = () => request("/api/cgm/sensor/");

/** 붙인 날 바꾸기 ("2026-12-08"). 바뀐 측정기 정보를 돌려받아요 */
export const updateSensorAttachedOn = (attachedOn) =>
  request("/api/cgm/sensor/", { method: "PATCH", body: { attached_on: attachedOn } });
