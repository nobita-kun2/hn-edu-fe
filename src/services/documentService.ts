import { type AxiosProgressEvent } from "axios";
import { api } from "./api";
import type { AddVideoLinkPayload, CourseDocument } from "../types/document.types";
import type { ApiResponse } from "../types/user.types";

export const documentService = {
  getByClass: (classId: number) =>
    api
      .get<ApiResponse<CourseDocument[]>>(`/documents/get-list-class-document?classId=${classId}`)
      .then((res) => res.data.result),

  getBySchedule: (scheduleId: number) =>
    api
      .get<ApiResponse<CourseDocument[]>>(`/documents/get-list-schedule-document?scheduleId=${scheduleId}`)
      .then((res) => res.data.result),

  getByCourse: (courseId: number) =>
    api
      .get<ApiResponse<CourseDocument[]>>(`/documents/get-list-course-document?courseId=${courseId}`)
      .then((res) => res.data.result),

  uploadForClass: (classId: number, file: File, onUploadProgress?: (event: AxiosProgressEvent) => void) => {
    const formData = new FormData();
    formData.append("file", file);
    return api
      .post<ApiResponse<CourseDocument>>(`/documents/upload-class-document?classId=${classId}`, formData, { onUploadProgress, timeout: 120000 })
      .then((res) => res.data.result);
  },

  uploadForSchedule: (scheduleId: number, file: File, onUploadProgress?: (event: AxiosProgressEvent) => void) => {
    const formData = new FormData();
    formData.append("file", file);
    return api
      .post<ApiResponse<CourseDocument>>(`/documents/upload-schedule-document?scheduleId=${scheduleId}`, formData, { onUploadProgress, timeout: 120000 })
      .then((res) => res.data.result);
  },

  uploadForCourse: (courseId: number, file: File, onUploadProgress?: (event: AxiosProgressEvent) => void) => {
    const formData = new FormData();
    formData.append("file", file);
    return api
      .post<ApiResponse<CourseDocument>>(`/documents/upload-course-document?courseId=${courseId}`, formData, { onUploadProgress, timeout: 120000 })
      .then((res) => res.data.result);
  },

  addVideoLinkForClass: (classId: number, payload: AddVideoLinkPayload) =>
    api
      .post<ApiResponse<CourseDocument>>(`/documents/add-class-video-link?classId=${classId}`, payload)
      .then((res) => res.data.result),

  addVideoLinkForCourse: (courseId: number, payload: AddVideoLinkPayload) =>
    api
      .post<ApiResponse<CourseDocument>>(`/documents/add-course-video-link?courseId=${courseId}`, payload)
      .then((res) => res.data.result),

  addVideoLinkForSchedule: (scheduleId: number, payload: AddVideoLinkPayload) =>
    api
      .post<ApiResponse<CourseDocument>>(`/documents/add-schedule-video-link?scheduleId=${scheduleId}`, payload)
      .then((res) => res.data.result),

  deleteDocument: (id: number) =>
    api.delete<ApiResponse<void>>(`/documents/delete-document?documentId=${id}`).then((res) => res.data),

  downloadBlob: (id: number) =>
    api.get(`/documents/download-document?documentId=${id}`, { responseType: "blob", timeout: 120000 }).then((res) => res.data as Blob),
};
