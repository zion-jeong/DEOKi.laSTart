import { careBase } from "./care.js";
import { request } from "./client.js";

/*
 * 덕이 로봇. [서버 준비 필요]
 * → { connected, battery, volume: 0~100 }, 등록한 로봇이 없으면 null
 */
export const fetchRobot = (linkId) => request(`${careBase(linkId)}/robot/`);

/** 기기 코드 6자리로 등록 */
export const registerRobot = (code) => request("/api/robot/", { method: "POST", body: { code } });
export const saveRobotVolume = (volume, linkId) =>
  request(`${careBase(linkId)}/robot/`, { method: "PATCH", body: { volume } });
export const reconnectRobot = () => request("/api/robot/reconnect/", { method: "POST" });
