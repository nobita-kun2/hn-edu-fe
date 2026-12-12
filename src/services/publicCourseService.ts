import { api } from "./api";
import type { ApiResponse } from "../types/user.types";
import type { PublicCourseDetail, PublicCourseResponse } from "../types/course.types";

export const publicCourseService = {
  getCourseDetail: (courseId: number, signal: AbortSignal) =>
    api.get<ApiResponse<PublicCourseDetail>>("/public/get-course-detail", { params: { courseId }, signal })
      .then((res) => res.data.result),
  getCourses: () =>
    api.get<ApiResponse<PublicCourseResponse[]>>("/public/get-list-course").then((res) => res.data.result),
};
