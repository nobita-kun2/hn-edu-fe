export const ROLES = {
  ADMIN: "ADMIN",
  TEACHER: "TEACHER",
  STUDENT: "STUDENT",
} as const;

export const ROLE_HOME_PATH: Record<string, string> = {
  [ROLES.ADMIN]: "/admin",
  [ROLES.TEACHER]: "/tutor",
  [ROLES.STUDENT]: "/student",
};
