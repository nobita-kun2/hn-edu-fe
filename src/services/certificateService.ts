import { api } from "./api";
import type { CertificateFilterParams, CertificateResponse } from "../types/certificate.types";
import type { ApiResponse } from "../types/user.types";

function toQueryParams(filters: CertificateFilterParams) {
  const params: Record<string, number> = {};
  if (filters.classId) params.classId = filters.classId;
  if (filters.courseId) params.courseId = filters.courseId;
  return params;
}

export const certificateService = {
  getCertificates: (filters?: CertificateFilterParams) =>
    api
      .get<ApiResponse<CertificateResponse[]>>("/admin/certificates/get-list-certificate", {
        params: filters ? toQueryParams(filters) : undefined,
      })
      .then((res) => res.data.result),

  issueCertificate: (classId: number, studentUserId: number) =>
    api
      .post<ApiResponse<CertificateResponse>>(`/admin/certificates/issue-certificate?classId=${classId}&studentUserId=${studentUserId}`)
      .then((res) => res.data.result),

  revokeCertificate: (id: number) =>
    api.delete<ApiResponse<void>>(`/admin/certificates/delete-certificate?certificateId=${id}`).then((res) => res.data),

  getMyCertificates: () =>
    api.get<ApiResponse<CertificateResponse[]>>("/profile/get-list-certificate").then((res) => res.data.result),
};
