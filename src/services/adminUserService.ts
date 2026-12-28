import { api } from "./api";
import type { AdminUserResponse, ApiResponse, UserRole } from "../types/user.types";

export interface TeacherHomepageSettings {
  userId: number;
  visibleOnHomepage: boolean;
  displayOrder: number;
  introductionVideoUrl: string | null;
  description: string | null;
}

export const adminUserService = {
  updateStudent: (userId: number, profile: { fullName: string; phone: string; description: string }) =>
    api.put<ApiResponse<AdminUserResponse>>("/admin/users/update-student", profile, { params: { userId } })
      .then((res) => res.data.result),

  getTeacherHomepageSettings: () =>
    api.get<ApiResponse<TeacherHomepageSettings[]>>("/admin/users/get-list-teacher-homepage-settings")
      .then((res) => res.data.result),

  updateTeacherHomepageSettings: ({ userId, ...settings }: TeacherHomepageSettings) =>
    api.put<ApiResponse<TeacherHomepageSettings>>("/admin/users/update-teacher-homepage-settings", settings, { params: { userId } })
      .then((res) => res.data.result),

  getUsers: (role?: UserRole) =>
    api
      .get<ApiResponse<AdminUserResponse[]>>("/admin/users/get-list-user", { params: role ? { role } : undefined })
      .then((res) => res.data.result),

  lock: (id: number) =>
    api
      .post<ApiResponse<AdminUserResponse>>(`/admin/users/lock-user?userId=${id}`)
      .then((res) => res.data.result),

  unlock: (id: number) =>
    api
      .post<ApiResponse<AdminUserResponse>>(`/admin/users/unlock-user?userId=${id}`)
      .then((res) => res.data.result),
};
