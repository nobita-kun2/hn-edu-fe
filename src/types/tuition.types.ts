export type TuitionPaymentStatus = "PAID" | "PENDING" | "OVERDUE";

export interface TuitionPayment {
  id: number;
  enrollmentId: number;
  classId: number;
  className: string;
  studentUserId: number;
  studentName: string;
  amount: number;
  paymentDate: string | null;
  period: string;
  status: TuitionPaymentStatus;
}

export interface CreateTuitionPaymentPayload {
  period: string;
  amount?: number;
}

export interface UpdateTuitionPaymentPayload {
  period: string;
  amount: number;
  paymentDate?: string;
  status: TuitionPaymentStatus;
}

export interface TuitionPaymentFilterParams {
  classId?: number;
  status?: TuitionPaymentStatus;
  period?: string;
}
