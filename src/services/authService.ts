import { api } from "./api";
import type { ApiResponse, AuthResponse, LoginPayload } from "../types/user.types";

export const authService = {
  login: (payload: LoginPayload) =>
    api
      .post<ApiResponse<AuthResponse>>("/auth/login", payload)
      .then((res) => res.data.result),

  refresh: (refreshToken: string) =>
    api
      .post<ApiResponse<AuthResponse>>("/auth/refresh-token", { refreshToken })
      .then((res) => res.data.result),

  logout: () => api.post<ApiResponse<void>>("/auth/logout").then((res) => res.data),
};
