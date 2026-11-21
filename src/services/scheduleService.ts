import { api } from "./api";
import type { Schedule, SchedulePayload } from "../types/class.types";
import type { ApiResponse } from "../types/user.types";
import { formatDate } from "../utils/format";

function toApiTime(time: string): string {
  return time.length === 5 ? `${time}:00` : time;
}

function toRequestPayload(payload: SchedulePayload) {
  return {
    ...payload,
    sessionDate: formatDate(payload.sessionDate),
    startTime: toApiTime(payload.startTime),
    endTime: toApiTime(payload.endTime),
  };
}

export const scheduleService = {
  getUpcoming: () =>
    api.get<ApiResponse<Schedule[]>>("/schedules/get-list-upcoming-schedule").then((res) => res.data.result),

  getByClass: (classId: number) =>
    api
      .get<ApiResponse<Schedule[]>>("/classes/get-list-class-schedule", { params: { classId } })
      .then((res) => res.data.result),

  create: (classId: number, payload: SchedulePayload) =>
    api
      .post<ApiResponse<Schedule>>(`/admin/classes/create-schedule?classId=${classId}`, toRequestPayload(payload))
      .then((res) => res.data.result),

  requestSchedule: (classId: number, payload: SchedulePayload) =>
    api
      .post<ApiResponse<Schedule>>("/classes/request-class-schedule", toRequestPayload(payload), { params: { classId } })
      .then((res) => res.data.result),

  reschedule: (id: number, payload: SchedulePayload) =>
    api
      .put<ApiResponse<Schedule>>(`/admin/schedules/reschedule-schedule?scheduleId=${id}`, toRequestPayload(payload))
      .then((res) => res.data.result),

  cancel: (id: number) =>
    api
      .post<ApiResponse<Schedule>>(`/admin/schedules/cancel-schedule?scheduleId=${id}`)
      .then((res) => res.data.result),

  complete: (id: number) =>
    api.post<ApiResponse<Schedule>>(`/schedules/complete-schedule?scheduleId=${id}`).then((res) => res.data.result),

  getPending: () =>
    api.get<ApiResponse<Schedule[]>>("/admin/schedules/get-list-pending-schedule").then((res) => res.data.result),

  approve: (id: number) =>
    api
      .post<ApiResponse<Schedule>>(`/admin/schedules/approve-schedule?scheduleId=${id}`)
      .then((res) => res.data.result),

  reject: (id: number) =>
    api.post<ApiResponse<Schedule>>(`/admin/schedules/reject-schedule?scheduleId=${id}`).then((res) => res.data.result),
};
