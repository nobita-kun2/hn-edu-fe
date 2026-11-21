import { api } from "./api";
import type {
  CreateTuitionPaymentPayload,
  TuitionPayment,
  TuitionPaymentFilterParams,
  UpdateTuitionPaymentPayload,
} from "../types/tuition.types";
import type { ApiResponse } from "../types/user.types";

function toQueryParams(filters: TuitionPaymentFilterParams) {
  const params: Record<string, string | number> = {};
  if (filters.classId) params.classId = filters.classId;
  if (filters.status) params.status = filters.status;
  if (filters.period) params.period = filters.period;
  return params;
}

export const tuitionService = {
  getPayments: (filters?: TuitionPaymentFilterParams) =>
    api
      .get<ApiResponse<TuitionPayment[]>>("/admin/payments/get-list-payment", {
        params: filters ? toQueryParams(filters) : undefined,
      })
      .then((res) => res.data.result),

  getStudentPayments: (classId: number, studentUserId: number) =>
    api
      .get<ApiResponse<TuitionPayment[]>>(`/admin/payments/get-list-student-class-payment?classId=${classId}&studentUserId=${studentUserId}`)
      .then((res) => res.data.result),

  createClassPayments: (classId: number, payload: CreateTuitionPaymentPayload) =>
    api
      .post<ApiResponse<TuitionPayment[]>>(`/admin/payments/create-class-payment?classId=${classId}`, payload)
      .then((res) => res.data.result),

  updatePayment: (id: number, payload: UpdateTuitionPaymentPayload) =>
    api.put<ApiResponse<TuitionPayment>>(`/admin/payments/update-payment?paymentId=${id}`, payload).then((res) => res.data.result),

  deletePayment: (id: number) =>
    api.delete<ApiResponse<void>>(`/admin/payments/delete-payment?paymentId=${id}`).then((res) => res.data),
};
