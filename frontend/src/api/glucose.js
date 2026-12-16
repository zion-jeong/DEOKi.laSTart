import { request } from "./client.js";

// 5분 간격 하루치
export const fetchReadings = (limit = 288) => request(`/api/glucose/readings/?limit=${limit}`);
