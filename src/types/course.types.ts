export interface Course {
  id: number;
  programId: number;
  name: string;
  description?: string;
  content?: string;
  totalSessions?: number;
  sessionContents?: Record<number, string>;
  examFormat?: string;
  visibleOnHomepage: boolean;
  activeClassCount: number;
  createdAt: string;
}

export interface CoursePayload {
  programId: number;
  name: string;
  description?: string;
  content?: string;
  totalSessions?: number;
  sessionContents?: Record<number, string>;
  examFormat?: string;
  visibleOnHomepage: boolean;
}

export interface PublicCourseResponse {
  id: number;
  programId: number;
  programName: string;
  upcomingClassCount: number;
  name: string;
  description?: string;
  content?: string;
  totalSessions?: number;
  sessionContents?: Record<string, string> | null;
  examFormat?: string;
  activeClassCount: number;
  createdAt: string;
}

export interface PublicCourseDetail {
  course: PublicCourseResponse;
  classes: {
    id: number;
    name: string;
    status: "ACTIVE" | "UPCOMING";
    openingDate?: string;
    teacherName?: string;
    teacherAvatarUrl?: string;
    currentStudents: number;
    maxStudents: number;
    schedule: { id: number; sessionDate: string; startTime: string; endTime: string }[];
  }[];
}
