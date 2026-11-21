import { api } from "./api";
import type { ApiResponse } from "../types/user.types";
import type { PublicCourseResponse } from "../types/course.types";

export const publicCourseService = {
  getCourses: () =>
    api.get<ApiResponse<PublicCourseResponse[]>>("/public/get-list-course").then((res) => res.data.result),
};
