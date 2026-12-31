import { careBase } from "./care.js";
import { request } from "./client.js";

/*
 * 일정 (오늘 할 일 · 달력). [서버 준비 필요]
 * 한 건: { schedule_id, kind, title, memo, date: "2026-12-16", time: "12:30", done,
 *         repeat: "none" | "daily" | "weekly", weekdays: [0(일)~6(토)] }
 * 반복 일정은 서버가 날짜마다 한 건씩 펼쳐서 줘요 (schedule_id는 같고 date가 달라요).
 * linkId가 있으면 보호자가 보는 돌보는 분의 일정 (바꾸기는 주보호자만).
 */
export const KINDS = [
  { value: "glucose", label: "혈당 측정", short: "혈당", dot: "bg-kind-glucose", tag: "bg-kind-glucose-soft text-kind-glucose-text" },
  { value: "meal", label: "식사", short: "식사", dot: "bg-kind-meal", tag: "bg-kind-meal-soft text-kind-meal-text" },
  { value: "medicine", label: "복약", short: "복약", dot: "bg-kind-medicine", tag: "bg-kind-medicine-soft text-kind-medicine-text" },
  { value: "hospital", label: "내원", short: "내원", dot: "bg-kind-hospital", tag: "bg-kind-hospital-soft text-kind-hospital-text" },
  { value: "exercise", label: "운동", short: "운동", dot: "bg-kind-exercise", tag: "bg-kind-exercise-soft text-kind-exercise-text" },
  { value: "walk", label: "산책", short: "산책", dot: "bg-kind-walk", tag: "bg-kind-walk-soft text-kind-walk-text" },
  { value: "other", label: "기타", short: "기타", dot: "bg-muted", tag: "bg-fill text-muted" },
];
export const kindOf = (value) => KINDS.find((k) => k.value === value) ?? KINDS[0];

/** from ~ to (둘 다 포함, 날짜 키) 일정 → 날짜 · 시간 순 */
export const fetchSchedules = (from, to, linkId) =>
  request(`${careBase(linkId)}/schedules/?from=${from}&to=${to}`).then((data) =>
    [...data.schedules].sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`)),
  );

export const addSchedule = (schedule, linkId) =>
  request(`${careBase(linkId)}/schedules/`, { method: "POST", body: schedule });
export const updateSchedule = (id, schedule, linkId) =>
  request(`${careBase(linkId)}/schedules/${id}/`, { method: "PATCH", body: schedule });
export const deleteSchedule = (id, linkId) => request(`${careBase(linkId)}/schedules/${id}/`, { method: "DELETE" });

/** 그 날 할 일 했음 표시 · 되돌리기 */
export const markDone = (id, date, done) =>
  request(`/api/schedules/${id}/done/`, { method: "POST", body: { date, done } });
