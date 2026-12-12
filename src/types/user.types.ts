export type UserRole = "ADMIN" | "TEACHER" | "STUDENT";

export type UserStatus = "PENDING" | "ACTIVE" | "LOCKED" | "REJECTED";

export interface User {
  id: number;
  username: string;
  fullName: string;
  role: UserRole;
  avatarUrl?: string | null;
}

export interface TutorProfile {
  id: string;
  userId: string;
  isApproved: boolean;
  bio?: string;
}

export interface ApiResponse<T> {
  code: string;
  message: string;
  result: T;
}

export interface LoginPayload {
  username: string;
  password: string;
}

export interface AuthResponse {
  token: string;
  tokenType: string;
  expiresInMs: number;
  refreshToken: string;
  refreshExpiresInMs: number;
  userId: number;
  username: string;
  fullName: string;
  role: UserRole;
}

export interface UserProfileResponse {
  id: number;
  username: string;
  fullName: string;
  phone?: string;
  role: UserRole;
  status: UserStatus;
  avatarUrl?: string | null;
  description?: string | null;
}

export interface UpdateProfilePayload {
  fullName: string;
  phone?: string;
  description?: string;
}

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
}

export interface AdminUserResponse {
  preferredTeacherName?: string;
  id: number;
  username: string;
  fullName: string;
  phone?: string;
  role: UserRole;
  status: UserStatus;
  createdAt: string;
  avatarUrl?: string | null;
  description?: string | null;
}

export interface PublicTeacherResponse {
  id: number;
  fullName: string;
  description?: string | null;
  avatarUrl?: string | null;
  introductionVideoUrl?: string | null;
}
