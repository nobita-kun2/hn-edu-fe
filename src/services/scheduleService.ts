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

export interface RescheduleRequest {
  id: number;
  scheduleId: number;
  classId: number;
  className: string;
  teacherName: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  requestedAt: string;
  reviewedAt?: string;
  rejectionReason?: string;
  oldSlot: SchedulePayload;
  newSlot: SchedulePayload;
  reason: string;
}

export const scheduleService = {
  history: (classId?: number) =>
    api.get<ApiResponse<RescheduleRequest[]>>("/schedules/get-reschedule-history", { params: { classId } })
      .then((res) => res.data.result),
  requestReschedule: (scheduleId: number, payload: SchedulePayload & { reason: string }) =>
    api.post("/schedules/create-reschedule-request", toRequestPayload(payload), { params: { scheduleId } }),
  getMyRescheduleRequests: (classId: number) =>
    api.get<ApiResponse<RescheduleRequest[]>>("/schedules/get-list-my-reschedule-request", { params: { classId } })
      .then(res => res.data.result),
  getRescheduleRequests: () =>
    api.get<ApiResponse<RescheduleRequest[]>>("/schedules/get-list-reschedule-request").then(res => res.data.result),
  approveReschedule: (requestId: number) =>
    api.post("/schedules/approve-reschedule-request", undefined, { params: { requestId } }),
  rejectReschedule: (requestId: number, reason: string) =>
    api.post("/schedules/reject-reschedule-request", { reason }, { params: { requestId } }),
  getAdminSchedules: () =>
    api.get<ApiResponse<Schedule[]>>("/admin/schedules/get-list-schedule").then((res) => res.data.result),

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
};
