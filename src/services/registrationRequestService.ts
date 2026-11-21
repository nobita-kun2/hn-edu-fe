import { api } from "./api";
import type { ApiResponse } from "../types/user.types";
import type {
  RegistrationRequest,
  RegistrationRequestPayload,
  RegistrationRole,
} from "../types/registration.types";

export const registrationRequestService = {
  submit: (payload: RegistrationRequestPayload) =>
    api.post<ApiResponse<void>>("/auth/create-registration-request", payload).then((res) => res.data),

  getPending: (role: RegistrationRole) =>
    api
      .get<ApiResponse<RegistrationRequest[]>>("/admin/registration-requests/get-list-pending-registration-request", {
        params: { role },
      })
      .then((res) => res.data.result),

  approve: (id: number) =>
    api.post<ApiResponse<void>>(`/admin/registration-requests/approve-registration-request?requestId=${id}`).then((res) => res.data),

  reject: (id: number) =>
    api.post<ApiResponse<void>>(`/admin/registration-requests/reject-registration-request?requestId=${id}`).then((res) => res.data),
};
