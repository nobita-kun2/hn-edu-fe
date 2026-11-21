export type ChatRole = "USER" | "ASSISTANT";

export interface ChatAction {
  code: string;
  label: string;
  path: string;
}

export interface ChatSession {
  id: number;
  title: string;
  startedAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: number;
  role: ChatRole;
  content: string;
  status: string;
  requestId: string | null;
  createdAt: string;
  action: ChatAction | null;
}
