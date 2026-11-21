export type RegistrationRole = "TEACHER" | "STUDENT";

export interface RegistrationRequestPayload {
  fullName: string;
  email: string;
  phone?: string;
  role: RegistrationRole;
  programId?: number;
}

export type RegistrationRequestStatus = "PENDING" | "APPROVED" | "REJECTED";

export interface RegistrationRequest {
  id: number;
  fullName: string;
  email: string;
  phone?: string;
  programId?: number;
  programName?: string;
  role: RegistrationRole;
  status: RegistrationRequestStatus;
  requestedAt: string;
  reviewedAt?: string;
}
