export type IntegrityEventType = "PAGE_LEFT" | "FULLSCREEN_EXIT" | "COPY_ATTEMPT" | "PASTE_ATTEMPT";
export type IntegrityEvent = { eventId: string; type: IntegrityEventType; occurredAt: string };

export const integrityLabels: Record<IntegrityEventType, string> = {
  PAGE_LEFT: "Rời màn hình làm bài",
  FULLSCREEN_EXIT: "Thoát toàn màn hình",
  COPY_ATTEMPT: "Sao chép nội dung đề",
  PASTE_ATTEMPT: "Dán nội dung vào đề",
};

/** Blur, visibilitychange and fullscreenchange often describe the same departure.
 * Defer reporting the departure briefly so a single action creates one record. */
export function monitorQuizIntegrity(report: (type: IntegrityEventType, occurredAt?: string) => void, doc: Document, win: Window) {
  let away = false;
  let hadFullscreen = Boolean(doc.fullscreenElement);
  let pending: number | undefined;
  let pendingType: IntegrityEventType | undefined;
  let detectedAt: string | undefined;
  function flushPending() {
    if (pending !== undefined) win.clearTimeout(pending);
    pending = undefined;
    const next = pendingType;
    const occurredAt = detectedAt;
    pendingType = undefined;
    detectedAt = undefined;
    if (next) { away = doc.hidden || !doc.hasFocus(); report(next, occurredAt); }
  }
  function departure(type: IntegrityEventType) {
    if (away) return;
    if (pending !== undefined) {
      if (type === "PAGE_LEFT") pendingType = type;
      return;
    }
    pendingType = type;
    detectedAt = new Date().toISOString();
    pending = win.setTimeout(flushPending, 250);
  }
  function visibility() {
    if (doc.hidden) { departure("PAGE_LEFT"); flushPending(); }
    // A visible tab can still report hasFocus() == false (e.g. mobile or
    // browser chrome focus). Visibility return itself ends the departure.
    else away = false;
  }
  function blur() { departure("PAGE_LEFT"); }
  function focus() { if (!doc.hidden) away = false; }
  function fullscreen() {
    const current = Boolean(doc.fullscreenElement);
    if (hadFullscreen && !current) departure("FULLSCREEN_EXIT");
    // Entering fullscreen is a new in-exam interaction even on browsers
    // which do not send a separate window focus event.
    if (!hadFullscreen && current && !doc.hidden) away = false;
    hadFullscreen = current;
  }
  function pagehide() {
    // The browser may suspend timers on exit. Flush synchronously for local buffering.
    if (pending !== undefined) win.clearTimeout(pending);
    pending = undefined;
    pendingType = undefined;
    if (!away) { away = true; report("PAGE_LEFT", detectedAt ?? new Date().toISOString()); }
    detectedAt = undefined;
  }
  doc.addEventListener("visibilitychange", visibility);
  doc.addEventListener("fullscreenchange", fullscreen);
  win.addEventListener("blur", blur);
  win.addEventListener("focus", focus);
  win.addEventListener("pagehide", pagehide);
  return () => {
    if (pending !== undefined) win.clearTimeout(pending);
    doc.removeEventListener("visibilitychange", visibility);
    doc.removeEventListener("fullscreenchange", fullscreen);
    win.removeEventListener("blur", blur);
    win.removeEventListener("focus", focus);
    win.removeEventListener("pagehide", pagehide);
  };
}

/** Best effort only: browser chrome and previously-open DevTools are outside page control. */
export function isInspectShortcut(event: Pick<KeyboardEvent, "key" | "ctrlKey" | "shiftKey" | "altKey" | "metaKey">) {
  const key = event.key.toLowerCase();
  if (key === "f12") return true;
  const inspectorKeys = ["i", "j", "c", "k", "e"];
  if ((event.ctrlKey && event.shiftKey || event.metaKey && event.altKey) && inspectorKeys.includes(key)) return true;
  // View page source on common Windows/Linux/macOS browsers.
  return key === "u" && (event.ctrlKey && !event.shiftKey || event.metaKey && event.altKey);
}
