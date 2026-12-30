import { useCallback, useEffect, useRef, useState } from "react";
import { flushQuizIntegrity, integrityDelivery, queueIntegrityEvent } from "../services/quizIntegrityService";
import { useAuth } from "./useAuth";
import { monitorQuizIntegrity, type IntegrityEvent, type IntegrityEventType } from "../utils/quizIntegrity";

const MAX_EVENTS = 1000;
const STORAGE_PREFIX = "hnedu:quiz-integrity:";

function readEvents(key: string): IntegrityEvent[] {
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem(key) ?? "[]");
    if (!Array.isArray(value)) return [];
    return value.filter(event => event && typeof event.eventId === "string" && typeof event.occurredAt === "string" &&
      ["PAGE_LEFT", "FULLSCREEN_EXIT", "COPY_ATTEMPT", "PASTE_ATTEMPT"].includes(event.type)).slice(-MAX_EVENTS);
  } catch { return []; }
}

export function useQuizIntegrity(quizId: number, attemptId: number | null, active: boolean) {
  const { user } = useAuth();
  const userId = user?.id;
  const key = attemptId === null ? null : `${STORAGE_PREFIX}${attemptId}`;
  const events = useRef<IntegrityEvent[]>([]);
  const [delivery, setDelivery] = useState({ pending: 0, limitReached: false });
  const [snapshot, setSnapshot] = useState<{ key: string | null; last: IntegrityEventType | null; count: number }>({ key: null, last: null, count: 0 });
  const report = useCallback((type: IntegrityEventType, occurredAt = new Date().toISOString()) => {
    if (!active || key === null || userId === undefined) return;
    const event = { eventId: crypto.randomUUID(), type, occurredAt };
    events.current = [...events.current, event].slice(-MAX_EVENTS);
    // Temporary browser buffer, not a trusted audit log; contains no answers or clipboard contents.
    try { sessionStorage.setItem(key, JSON.stringify(events.current)); } catch { /* Storage may be disabled. */ }
    setSnapshot({ key, last: type, count: events.current.length });
    queueIntegrityEvent(userId, quizId, event);
    setDelivery(integrityDelivery(userId, quizId));
    void flushQuizIntegrity(userId, quizId).then(() => setDelivery(integrityDelivery(userId, quizId)));
  }, [active, key, quizId, userId]);
  useEffect(() => {
    if (!active || key === null || userId === undefined) return;
    events.current = readEvents(key);
    setSnapshot({ key, last: events.current.at(-1)?.type ?? null, count: events.current.length });
    const stopMonitor = monitorQuizIntegrity(report, document, window);
    const refresh = () => setDelivery(integrityDelivery(userId, quizId));
    refresh();
    const timer = window.setInterval(refresh, 1000);
    return () => { stopMonitor(); window.clearInterval(timer); };
  }, [active, key, report, quizId, userId]);
  return { report, count: snapshot.key === key ? snapshot.count : 0, last: snapshot.key === key ? snapshot.last : null, ...delivery };
}
