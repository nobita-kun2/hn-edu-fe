export type ClassStatus = "ACTIVE" | "CLOSED";

export interface ClassStudent {
  id: number;
  fullName: string;
  username: string;
  phone?: string;
}

export interface ClassEntity {
  id: number;
  name: string;
  courseId: number;
  teacherId: number;
  teacherName?: string;
  tuitionFee: number;
  maxStudents: number;
  currentStudents: number;
  status: ClassStatus;
  createdAt: string;
  students?: ClassStudent[];
  hasCertificate: boolean;
  /** Required by the API but no longer configurable from the UI — course-level
   * visibility is what actually controls the homepage now. Always sent as true. */
  visibleOnHomepage: boolean;
}

export interface CreateClassPayload {
  name: string;
  courseId: number;
  teacherId: number;
  tuitionFee: number;
  maxStudents: number;
  hasCertificate: boolean;
  visibleOnHomepage: boolean;
}

export interface UpdateClassPayload {
  name?: string;
  teacherId: number;
  tuitionFee: number;
  maxStudents: number;
  hasCertificate: boolean;
  visibleOnHomepage: boolean;
}

export interface ClassFilterParams {
  name?: string;
  teacherName?: string;
  createdFrom?: string;
  createdTo?: string;
  courseId?: number;
  status?: ClassStatus;
}

export type ScheduleStatus = "PENDING_APPROVAL" | "SCHEDULED" | "COMPLETED" | "CANCELLED" | "REJECTED";

export interface Schedule {
  id: number;
  classId: number;
  className?: string;
  sessionDate: string;
  startTime: string;
  endTime: string;
  status: ScheduleStatus;
  note?: string;
}

export interface SchedulePayload {
  sessionDate: string;
  startTime: string;
  endTime: string;
  note?: string;
}
