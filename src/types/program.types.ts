export interface Program {
  id: number;
  name: string;
  description?: string;
  visibleOnHomepage: boolean;
  createdAt: string;
}

export interface ProgramPayload {
  name: string;
  description?: string;
  visibleOnHomepage: boolean;
}
