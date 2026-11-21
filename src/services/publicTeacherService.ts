import { api } from "./api";
import type { ApiResponse, PublicTeacherResponse } from "../types/user.types";

export const publicTeacherService = {
  getTeachers: () =>
    api.get<ApiResponse<PublicTeacherResponse[]>>("/public/get-list-teacher").then((res) => res.data.result),
};
