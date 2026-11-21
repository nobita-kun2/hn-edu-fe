import { api } from "./api";
import type { Program, ProgramPayload } from "../types/program.types";
import type { ApiResponse } from "../types/user.types";

export const programService = {
  getPrograms: () =>
    api.get<ApiResponse<Program[]>>("/programs/get-list-program").then((res) => res.data.result),

  getProgramById: (id: number) =>
    api.get<ApiResponse<Program>>(`/programs/get-program?programId=${id}`).then((res) => res.data.result),

  createProgram: (payload: ProgramPayload) =>
    api.post<ApiResponse<Program>>("/programs/create-program", payload).then((res) => res.data.result),

  updateProgram: (id: number, payload: ProgramPayload) =>
    api.put<ApiResponse<Program>>(`/programs/update-program?programId=${id}`, payload).then((res) => res.data.result),

  deleteProgram: (id: number) =>
    api.delete<ApiResponse<void>>(`/programs/delete-program?programId=${id}`).then((res) => res.data),
};
