import { api } from "./api";
import type { ApiResponse } from "../types/user.types";
import type { IntegrityEvent, IntegrityEventType } from "../utils/quizIntegrity";

export interface IntegrityReceipt { eventCount: number; acceptedEventIds: string[]; limitReached: boolean }
export interface IntegritySummary {
  attemptId: number | null; studentUserId: number; studentName: string;
  status: "NOT_STARTED" | "IN_PROGRESS" | "SUBMITTED"; eventCount: number; lastReceivedAt: string | null;
}
export interface IntegrityDetail { eventId: string; type: IntegrityEventType; occurredAt: string; receivedAt: string }

export const quizIntegrityService = {
  log: (quizId: number, events: IntegrityEvent[]) => api.post<ApiResponse<IntegrityReceipt>>("/quizzes/log-attempt-events", { events }, { params: { quizId } }).then(r => r.data.result),
  summaries: (classId: number, quizId: number) => api.get<ApiResponse<IntegritySummary[]>>("/quizzes/get-attempt-integrity", { params: { classId, quizId } }).then(r => r.data.result),
  details: (classId: number, quizId: number, attemptId: number) => api.get<ApiResponse<IntegrityDetail[]>>("/quizzes/get-attempt-integrity-events", { params: { classId, quizId, attemptId } }).then(r => r.data.result),
};

// Per-event storage keys avoid one tab overwriting another tab's pending records.
const PREFIX = "hnedu:quiz-integrity-outbox:";
const MAX_AGE = 7 * 24 * 60 * 60 * 1000;
const memory = new Map<string, IntegrityEvent>();
const inFlight = new Map<string, Promise<void>>();
const backoff = new Map<string, number>();
const capped = new Set<string>();
const scope = (userId: number, quizId: number) => `${PREFIX}${userId}:${quizId}:`;

function remove(key: string) {
  memory.delete(key);
  try { localStorage.removeItem(key); } catch { /* Storage is optional. */ }
}
function readPending(prefix: string) {
  const result = new Map([...memory].filter(([key]) => key.startsWith(prefix)));
  const expired: string[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key?.startsWith(prefix)) continue;
      try {
        const event = JSON.parse(localStorage.getItem(key) ?? "null") as IntegrityEvent | null;
        if (!event || !Number.isFinite(Date.parse(event.occurredAt)) || Date.now() - Date.parse(event.occurredAt) > MAX_AGE) expired.push(key);
        else result.set(key, event);
      } catch { expired.push(key); }
    }
  } catch { /* Continue with in-memory queue. */ }
  for (const key of expired) { result.delete(key); remove(key); }
  return result;
}
export function queueIntegrityEvent(userId: number, quizId: number, event: IntegrityEvent) {
  const prefix = scope(userId, quizId);
  if (capped.has(prefix)) return;
  const key = prefix + event.eventId;
  try { localStorage.setItem(key, JSON.stringify(event)); }
  catch { memory.set(key, event); }
}
export function integrityDelivery(userId: number, quizId: number) {
  const prefix = scope(userId, quizId);
  return { pending: readPending(prefix).size, limitReached: capped.has(prefix) };
}
function currentStudent(userId: number) {
  try { const user = JSON.parse(localStorage.getItem("user") ?? "null"); return user?.id === userId && user.role === "STUDENT"; }
  catch { return false; }
}
export function flushQuizIntegrity(userId: number, quizId: number): Promise<void> {
  const prefix = scope(userId, quizId);
  const running = inFlight.get(prefix);
  if (running) return running;
  if (!currentStudent(userId) || (backoff.get(prefix) ?? 0) > Date.now()) return Promise.resolve();
  const events = [...readPending(prefix)].slice(0, 50);
  if (!events.length) return Promise.resolve();
  const next = (async () => {
    try {
      const receipt = await quizIntegrityService.log(quizId, events.map(([, event]) => event));
      const accepted = new Set(receipt.acceptedEventIds);
      for (const [key, event] of events) if (accepted.has(event.eventId)) remove(key);
      if (receipt.limitReached) {
        capped.add(prefix);
        for (const key of readPending(prefix).keys()) remove(key);
      }
      backoff.delete(prefix);
    } catch { backoff.set(prefix, Date.now() + 30000); }
    finally { inFlight.delete(prefix); }
  })();
  inFlight.set(prefix, next);
  return next;
}
export function flushStudentIntegrity(userId: number) {
  const prefix = `${PREFIX}${userId}:`;
  const quizzes = new Set<number>();
  for (const key of readPending(prefix).keys()) {
    const quizId = Number(key.slice(prefix.length).split(":")[0]);
    if (Number.isSafeInteger(quizId) && quizId > 0) quizzes.add(quizId);
  }
  for (const quizId of quizzes) void flushQuizIntegrity(userId, quizId);
}
