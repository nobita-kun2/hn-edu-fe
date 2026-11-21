export interface CertificateResponse {
  id: number;
  certificateNumber: string;
  enrollmentId: number;
  classId: number;
  className: string;
  courseId: number;
  courseName: string;
  studentUserId: number;
  studentName: string;
  issuedAt: string;
}

export interface CertificateFilterParams {
  classId?: number;
  courseId?: number;
}
