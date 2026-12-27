import { api } from "./api";
import type {
  Quiz,
  QuizAnswerPayload,
  QuizPayload,
  QuizSubmission,
  QuestionStat,
} from "../types/quiz.types";
import type { ApiResponse } from "../types/user.types";
import { formatDateTime } from "../utils/format";

function toRequestPayload(payload: QuizPayload) {
  return { ...payload, dueDate: payload.dueDate ? formatDateTime(payload.dueDate) : undefined };
}

export interface ClassReport {
  attendance: { scheduleId: number; date: string; startTime: string; studentId: number; status: "PRESENT" | "ABSENT" | "LATE" }[];
  students: { id: number; name: string; present: number; late: number; absent: number }[];
  quizzes: { id: number; title: string; shared: boolean }[];
  submissions: Omit<QuizSubmission, "answers" | "studentName">[];
  questions: (Omit<QuestionStat, "correctPercentage"> & { quizId: number })[];
}

export const quizService = {
  getClassReport: (classId: number) =>
    api.get<ApiResponse<ClassReport>>("/quizzes/get-class-report", { params: { classId } })
      .then((res) => res.data.result),

  getQuizzesByClass: (classId: number) =>
    api.get<ApiResponse<Quiz[]>>(`/quizzes/get-list-class-quiz?classId=${classId}`).then((res) => res.data.result),

  getQuizzesByCourse: (courseId: number) =>
    api.get<ApiResponse<Quiz[]>>(`/quizzes/get-list-course-quiz?courseId=${courseId}`).then((res) => res.data.result),

  getQuizById: (id: number) =>
    api.get<ApiResponse<Quiz>>(`/quizzes/get-quiz?quizId=${id}`).then((res) => res.data.result),

  createQuiz: (classId: number, payload: QuizPayload, scheduleId?: number) =>
    api
      .post<ApiResponse<Quiz>>("/quizzes/create-class-quiz", toRequestPayload(payload), { params: { classId, scheduleId } })
      .then((res) => res.data.result),

  createQuizForCourse: (courseId: number, payload: QuizPayload) =>
    api
      .post<ApiResponse<Quiz>>(`/quizzes/create-course-quiz?courseId=${courseId}`, toRequestPayload(payload))
      .then((res) => res.data.result),

  updateQuiz: (id: number, payload: QuizPayload) =>
    api
      .put<ApiResponse<Quiz>>(`/quizzes/update-quiz?quizId=${id}`, toRequestPayload(payload))
      .then((res) => res.data.result),

  deleteQuiz: (id: number) => api.delete<ApiResponse<void>>(`/quizzes/delete-quiz?quizId=${id}`).then((res) => res.data),

  submit: (id: number, answers: QuizAnswerPayload[]) =>
    api
      .post<ApiResponse<QuizSubmission>>(`/quizzes/submit-quiz?quizId=${id}`, { answers })
      .then((res) => res.data.result),

  getSubmissions: (id: number, classId?: number) =>
    api
      .get<ApiResponse<QuizSubmission[]>>("/quizzes/get-list-submission", { params: { quizId: id, classId } })
      .then((res) => res.data.result),

  getMySubmission: (id: number) =>
    api
      .get<ApiResponse<QuizSubmission>>(`/quizzes/get-my-submission?quizId=${id}`)
      .then((res) => res.data.result)
      .catch((err) => {
        if (err?.response?.status === 404) return null;
        throw err;
      }),

  getStatistics: (id: number, classId?: number) =>
    api
      .get<ApiResponse<QuestionStat[]>>("/quizzes/get-quiz-statistics", { params: { quizId: id, classId } })
      .then((res) => res.data.result),
};
