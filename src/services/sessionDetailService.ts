import { api } from "./api";
import type { Schedule } from "../types/class.types";
import type { CourseDocument } from "../types/document.types";
import type { QuizSkillType } from "../types/quiz.types";
import type { ApiResponse } from "../types/user.types";

export type AttendanceStatus = "PRESENT" | "ABSENT" | "LATE";
export interface AttendanceEntry { studentId: number; status: AttendanceStatus }

export interface SessionDetail {
  schedule: Schedule;
  courseName: string;
  teacherName: string;
  lessonNumber: number | null;
  totalSessions: number | null;
  lessonContent: string | null;
  inProgress: boolean;
  editable: boolean;
  students: { id: number; fullName: string; status: AttendanceStatus | null }[];
  documents: CourseDocument[];
  quizzes: { id: number; title: string; skillType: QuizSkillType; timeLimitMinutes: number | null }[];
}

export const sessionDetailService = {
  get: (scheduleId: number, signal?: AbortSignal) =>
    api.get<ApiResponse<SessionDetail>>("/schedules/get-session-detail", { params: { scheduleId }, signal })
      .then(response => response.data.result),
  saveAttendance: (scheduleId: number, entries: AttendanceEntry[]) =>
    api.put("/schedules/save-session-attendance", { entries }, { params: { scheduleId } }),
  setLessonNumber: (scheduleId: number, lessonNumber: number | null) =>
    api.put("/schedules/update-session-lesson", { lessonNumber }, { params: { scheduleId } }),
};
