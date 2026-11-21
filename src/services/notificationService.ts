import { api } from "./api";
import type { ApiResponse } from "../types/user.types";

export interface NotificationItem {
  id: number;
  type: string;
  title: string;
  message: string;
  targetPath: string;
  createdAt: string;
  readAt: string | null;
}
export interface NotificationInbox {
  items: NotificationItem[];
  totalElements: number;
  totalPages: number;
  unreadCount: number;
}
export const notificationService = {
  list: (page = 0, size = 20) => api.get<ApiResponse<NotificationInbox>>("/notifications/get-list-notification", { params: { page, size } }).then(r => r.data.result),
  read: (id: number) => api.patch(`/notifications/mark-as-read?notificationId=${id}`),
  readAll: () => api.patch("/notifications/mark-all-as-read"),
};
