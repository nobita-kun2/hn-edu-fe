export interface Course {
  id: number;
  programId: number;
  name: string;
  description?: string;
  visibleOnHomepage: boolean;
  activeClassCount: number;
  createdAt: string;
}

export interface CoursePayload {
  programId: number;
  name: string;
  description?: string;
  visibleOnHomepage: boolean;
}

export interface PublicCourseResponse {
  id: number;
  programId: number;
  programName: string;
  name: string;
  description?: string;
  activeClassCount: number;
  createdAt: string;
}
