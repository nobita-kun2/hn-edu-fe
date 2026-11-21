import { api } from "./api";
import type { ChatAction, ChatMessage, ChatSession } from "../types/chatbot.types";
import type { ApiResponse } from "../types/user.types";

const streamHeaders = { Accept: "text/event-stream, application/json" };

export async function readChatReply(
  stream: ReadableStream<Uint8Array>,
  onDelta: (text: string) => void,
): Promise<{ messageId: number; action?: ChatAction }> {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) throw new Error("Kết nối bị ngắt trước khi nhận đủ câu trả lời.");
      buffer += decoder.decode(value, { stream: true });
      let boundary = buffer.indexOf("\n\n");
      while (boundary !== -1) {
        const frame = buffer.slice(0, boundary);
        buffer = buffer.slice(boundary + 2);
        const event = /^event: *(.*)$/m.exec(frame)?.[1];
        const data = /^data: *(.*)$/m.exec(frame)?.[1];
        if (data && event === "delta") onDelta((JSON.parse(data) as { text: string }).text);
        if (data && event === "done") return JSON.parse(data);
        if (data && event === "error") throw new Error((JSON.parse(data) as { message: string }).message);
        boundary = buffer.indexOf("\n\n");
      }
    }
  } finally {
    await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}

export const chatbotService = {
  getSessions: (page = 0, size = 20, signal?: AbortSignal) =>
    api.get<ApiResponse<ChatSession[]>>("/chatbot/get-sessions", { params: { page, size }, signal })
      .then((res) => res.data.result),

  createSession: (title?: string, signal?: AbortSignal) =>
    api.post<ApiResponse<ChatSession>>("/chatbot/create-session", { title }, { signal })
      .then((res) => res.data.result),

  deleteSession: (sessionId: number, signal?: AbortSignal) =>
    api.delete<ApiResponse<void>>("/chatbot/delete-session", { params: { sessionId }, signal }),

  getHistory: (sessionId: number, before?: number, size = 30, signal?: AbortSignal) =>
    api.get<ApiResponse<ChatMessage[]>>("/chatbot/get-messages", { params: { sessionId, before, size }, signal })
      .then((res) => res.data.result),

  sendMessage: (sessionId: number, payload: { requestId: string; content: string; classId?: number }, signal?: AbortSignal) =>
    api.post<ReadableStream<Uint8Array>>("/chatbot/send-message", payload, {
      params: { sessionId }, adapter: "fetch", responseType: "stream", headers: streamHeaders, timeout: 0, signal,
    }).then((res) => res.data),

  retryMessage: (sessionId: number, requestId: string, signal?: AbortSignal) =>
    api.post<ReadableStream<Uint8Array>>("/chatbot/retry-message", undefined, {
      params: { sessionId, requestId }, adapter: "fetch", responseType: "stream", headers: streamHeaders, timeout: 0, signal,
    }).then((res) => res.data),
};
