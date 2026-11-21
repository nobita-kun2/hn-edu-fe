import { api } from "./api";
import type {
  ClassEntity,
  ClassFilterParams,
  CreateClassPayload,
  UpdateClassPayload,
} from "../types/class.types";
import type { ApiResponse } from "../types/user.types";
import { formatDate } from "../utils/format";

function toQueryParams(filters: ClassFilterParams) {
  const params: Record<string, string | number> = {};
  if (filters.name) params.name = filters.name;
  if (filters.teacherName) params.teacherName = filters.teacherName;
  if (filters.createdFrom) params.createdFrom = formatDate(filters.createdFrom);
  if (filters.createdTo) params.createdTo = formatDate(filters.createdTo);
  if (filters.courseId) params.courseId = filters.courseId;
  if (filters.status) params.status = filters.status;
  return params;
}

export const classService = {
  getClasses: (filters?: ClassFilterParams, signal?: AbortSignal) =>
    api
      .get<ApiResponse<ClassEntity[]>>("/classes/get-list-class", { params: filters ? toQueryParams(filters) : undefined, signal })
      .then((res) => res.data.result),

  getMyClasses: () =>
    api.get<ApiResponse<ClassEntity[]>>("/classes/get-list-my-class").then((res) => res.data.result),

  getClassById: (id: number) =>
    api.get<ApiResponse<ClassEntity>>(`/classes/get-class?classId=${id}`).then((res) => res.data.result),

  createClass: (payload: CreateClassPayload) =>
    api.post<ApiResponse<ClassEntity>>("/admin/classes/create-class", payload).then((res) => res.data.result),

  updateClass: (id: number, payload: UpdateClassPayload) =>
    api
      .put<ApiResponse<ClassEntity>>(`/admin/classes/update-class?classId=${id}`, payload)
      .then((res) => res.data.result),

  closeClass: (id: number) =>
    api
      .post<ApiResponse<ClassEntity>>(`/admin/classes/close-class?classId=${id}`)
      .then((res) => res.data.result),

  adminEnroll: (classId: number, studentUserId: number) =>
    api
      .post<ApiResponse<void>>(`/admin/classes/enroll-student?classId=${classId}`, { studentUserId })
      .then((res) => res.data),

  adminDrop: (classId: number, studentUserIds: number[]) =>
    api
      .post<ApiResponse<void>>(`/admin/classes/drop-students?classId=${classId}`, { studentUserIds })
      .then((res) => res.data),
};
