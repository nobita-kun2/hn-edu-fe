import { api } from "./api";
import type { ApiResponse } from "../types/user.types";
import type { PublicStats } from "../types/stats.types";

export const publicStatsService = {
  getStats: () => api.get<ApiResponse<PublicStats>>("/public/get-stats").then((res) => res.data.result),
};
