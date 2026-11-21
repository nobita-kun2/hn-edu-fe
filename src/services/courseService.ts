import { api } from "./api";
import type { Course, CoursePayload } from "../types/course.types";
import type { ApiResponse } from "../types/user.types";

export const courseService = {
  getCourses: () =>
    api.get<ApiResponse<Course[]>>("/courses/get-list-course").then((res) => res.data.result),

  getCourseById: (id: number) =>
    api.get<ApiResponse<Course>>(`/courses/get-course?courseId=${id}`).then((res) => res.data.result),

  createCourse: (payload: CoursePayload) =>
    api.post<ApiResponse<Course>>("/courses/create-course", payload).then((res) => res.data.result),

  updateCourse: (id: number, payload: CoursePayload) =>
    api.put<ApiResponse<Course>>(`/courses/update-course?courseId=${id}`, payload).then((res) => res.data.result),

  deleteCourse: (id: number) =>
    api.delete<ApiResponse<void>>(`/courses/delete-course?courseId=${id}`).then((res) => res.data),
};
