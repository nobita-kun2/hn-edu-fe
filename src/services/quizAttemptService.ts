import { api } from "./api";
import type { ApiResponse } from "../types/user.types";
export interface Attempt {
  receivedAt: number;
  id: number; status: "NOT_STARTED" | "IN_PROGRESS" | "SUBMITTED";
  serverTime: string; startedAt: string | null; expiresAt: string | null;
  answers: { questionId: number; selectedChoiceId: number | null }[];
}
function received(attempt: Attempt): Attempt { return { ...attempt, receivedAt: performance.now() }; }
export const quizAttemptService = {
  state: (id: number) => api.get<ApiResponse<Attempt>>(`/quizzes/get-attempt?quizId=${id}`).then(r => received(r.data.result)),
  start: (id: number) => api.post<ApiResponse<Attempt>>(`/quizzes/start-attempt?quizId=${id}`).then(r => received(r.data.result)),
  save: (id: number, questionId: number, selectedChoiceId: number) => api.put<ApiResponse<Attempt>>(`/quizzes/save-attempt-answer?quizId=${id}`, { questionId, selectedChoiceId }).then(r => received(r.data.result)),
};
