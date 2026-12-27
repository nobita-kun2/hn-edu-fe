import { type AxiosProgressEvent } from "axios";
import { api } from "./api";
import type {
  ApiResponse,
  ChangePasswordPayload,
  UpdateProfilePayload,
  UserProfileResponse,
} from "../types/user.types";
import type { TuitionPayment } from "../types/tuition.types";

export const profileService = {
  getProfile: () =>
    api.get<ApiResponse<UserProfileResponse>>("/profile/get-profile").then((res) => res.data.result),

  getMyPayments: () =>
    api.get<ApiResponse<TuitionPayment[]>>("/profile/get-list-payment").then((res) => res.data.result),

  updateProfile: (payload: UpdateProfilePayload) =>
    api
      .post<ApiResponse<UserProfileResponse>>("/profile/update-profile", payload)
      .then((res) => res.data.result),

  uploadAvatar: (file: File, onUploadProgress?: (event: AxiosProgressEvent) => void) => {
    const formData = new FormData();
    formData.append("file", file);
    return api
      .post<ApiResponse<UserProfileResponse>>("/profile/upload-avatar", formData, { onUploadProgress, timeout: 120000 })
      .then((res) => res.data.result);
  },

  changePassword: (payload: ChangePasswordPayload) =>
    api.post<ApiResponse<void>>("/profile/change-password", payload).then((res) => res.data),
};
