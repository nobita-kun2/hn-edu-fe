import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import test from "node:test";
import ts from "typescript";

// Execute the real shared helpers without introducing a second browser bundler.
async function loadHelper(name) {
  const source = readFileSync(new URL(`../src/utils/${name}.ts`, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2023 },
  });
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);
}

const { compareSchedules } = await loadHelper("format");
const { mapConcurrent } = await loadHelper("mapConcurrent");
const slot = (sessionDate, startTime = "10:00:00") => ({ sessionDate, startTime });

test("upcoming dates remain chronological across a month boundary", () => {
  assert.ok(compareSchedules(slot("30/11/2026"), slot("01/12/2026")) < 0);
});
test("upcoming dates remain chronological across a year boundary", () => {
  assert.ok(compareSchedules(slot("31/12/2026"), slot("01/01/2027")) < 0);
});
test("ISO and display-format dates compare equally", () => {
  assert.equal(compareSchedules(slot("2026-11-20"), slot("20/11/2026")), 0);
});
test("same-day sessions are ordered by start time", () => {
  assert.ok(compareSchedules(slot("20/11/2026", "09:00:00"), slot("20/11/2026", "10:00:00")) < 0);
});
test("copying sort does not mutate the API response", () => {
  const response = [slot("01/12/2026"), slot("30/11/2026")];
  assert.equal(response.toSorted(compareSchedules)[0].sessionDate, "30/11/2026");
  assert.equal(response[0].sessionDate, "01/12/2026");
});
test("dashboard reads respect the configured concurrency limit", async () => {
  let active = 0;
  let peak = 0;
  await mapConcurrent(Array.from({ length: 12 }, (_, i) => i), async () => {
    active++;
    peak = Math.max(peak, active);
    await new Promise(resolve => setTimeout(resolve, 5));
    active--;
  }, 4);
  assert.equal(peak, 4);
});
test("out-of-order completions retain input order", async () => {
  const values = [3, 1, 2, 0];
  const result = await mapConcurrent(values, async value => {
    await new Promise(resolve => setTimeout(resolve, value * 3));
    return value * 2;
  });
  assert.deepEqual(result, [6, 2, 4, 0]);
});
test("an empty batch does not invoke the worker", async () => {
  let called = false;
  assert.deepEqual(await mapConcurrent([], async () => { called = true; }), []);
  assert.equal(called, false);
});

const { circularIndex, circularStops, circularSlots } = await loadHelper("circularCarousel");

test("eight teachers advance two at a time and wrap in both directions", () => {
  const page = start => Array.from({ length: 4 }, (_, i) => circularIndex(start + i, 8) + 1);
  assert.deepEqual([0, 2, 4, 6, 8].map(page), [
    [1, 2, 3, 4], [3, 4, 5, 6], [5, 6, 7, 8], [7, 8, 1, 2], [1, 2, 3, 4],
  ]);
  assert.deepEqual(page(-2), [7, 8, 1, 2]);
  assert.deepEqual(circularStops(8, 2), [0, 2, 4, 6]);
});

test("odd teacher count visits every start without duplicating visible teachers", () => {
  assert.deepEqual(circularStops(5, 2), [0, 2, 4, 1, 3]);
  for (const start of circularStops(5, 2)) {
    assert.equal(new Set(Array.from({ length: 4 }, (_, i) => circularIndex(start + i, 5))).size, 4);
  }
});

test("teacher track provides sliding buffers only when needed", () => {
  assert.deepEqual(circularSlots(0, 4, 4, 2), [0, 1, 2, 3]);
  assert.deepEqual(circularSlots(6, 8, 4, 2).map(i => circularIndex(i, 8) + 1), [5, 6, 7, 8, 1, 2, 3, 4]);
  assert.deepEqual(circularSlots(0, 8, 1, 1), [-1, 0, 1]);
  assert.deepEqual(circularStops(8, 1), [0, 1, 2, 3, 4, 5, 6, 7]);
});

test("three testimonials advance two at a time and wrap, without changing the layout", () => {
  const page = start => Array.from({ length: 3 }, (_, i) => circularIndex(start + i, 8) + 1);
  assert.deepEqual([0, 2, 4, 6, 8, -2].map(page), [
    [1, 2, 3], [3, 4, 5], [5, 6, 7], [7, 8, 1], [1, 2, 3], [7, 8, 1],
  ]);
  assert.deepEqual(circularSlots(0, 3, 3, 2), [0, 1, 2]);
});

const { monitorQuizIntegrity } = await loadHelper("quizIntegrity");
function integrityFixture() {
  const doc = Object.assign(new EventTarget(), { hidden: false, fullscreenElement: null, focused: true, hasFocus() { return this.focused; } });
  const win = new EventTarget();
  let sequence = 0;
  const timers = new Map();
  win.setTimeout = fn => { timers.set(++sequence, fn); return sequence; };
  win.clearTimeout = id => timers.delete(id);
  const events = [];
  const dispatch = (target, event) => target.dispatchEvent(new Event(event));
  const flush = () => { for (const [id, fn] of timers) { timers.delete(id); fn(); } };
  return { doc, win, events, dispatch, flush, start: () => monitorQuizIntegrity(type => events.push(type), doc, win) };
}

test("tab switch coalesces blur, fullscreen exit and visibility signals", () => {
  const f = integrityFixture();
  f.doc.fullscreenElement = {};
  const stop = f.start();
  f.doc.focused = false;
  f.dispatch(f.win, "blur");
  f.doc.fullscreenElement = null;
  f.dispatch(f.doc, "fullscreenchange");
  f.doc.hidden = true;
  f.dispatch(f.doc, "visibilitychange");
  f.flush();
  assert.deepEqual(f.events, ["PAGE_LEFT"]);
  f.dispatch(f.win, "blur");
  f.flush();
  assert.equal(f.events.length, 1);
  f.doc.hidden = false; f.doc.focused = true;
  f.dispatch(f.doc, "visibilitychange"); f.dispatch(f.win, "focus");
  f.doc.focused = false; f.dispatch(f.win, "blur"); f.flush();
  assert.deepEqual(f.events, ["PAGE_LEFT", "PAGE_LEFT"]);
  stop();
});

test("quick return before debounce does not hide the next departure", () => {
  const f = integrityFixture(); const stop = f.start();
  f.doc.focused = false; f.dispatch(f.win, "blur");
  f.doc.focused = true; f.dispatch(f.win, "focus"); f.flush();
  f.doc.focused = false; f.dispatch(f.win, "blur"); f.flush();
  assert.deepEqual(f.events, ["PAGE_LEFT", "PAGE_LEFT"]);
  stop();
});

test("fullscreen exit alone shows a warning; cleanup prevents later signals", () => {
  const f = integrityFixture(); const stop = f.start();
  f.doc.fullscreenElement = {}; f.dispatch(f.doc, "fullscreenchange");
  f.doc.fullscreenElement = null; f.dispatch(f.doc, "fullscreenchange"); f.flush();
  assert.deepEqual(f.events, ["FULLSCREEN_EXIT"]);
  f.dispatch(f.win, "blur"); stop(); f.flush();
  f.dispatch(f.win, "pagehide");
  assert.deepEqual(f.events, ["FULLSCREEN_EXIT"]);
});

test("pagehide synchronously records reload once even with a pending blur", () => {
  const f = integrityFixture(); const stop = f.start();
  f.dispatch(f.win, "blur"); f.dispatch(f.win, "pagehide"); f.flush();
  f.dispatch(f.win, "pagehide");
  assert.deepEqual(f.events, ["PAGE_LEFT"]);
  stop();
});

const { isInspectShortcut } = await loadHelper("quizIntegrity");
const key = (value, modifiers = {}) => ({ key: value, ctrlKey: false, shiftKey: false, altKey: false, metaKey: false, ...modifiers });
test("common inspect and view-source shortcuts are recognized across platforms", () => {
  assert.ok(isInspectShortcut(key("F12")));
  for (const k of ["I", "J", "C", "K", "E"]) {
    assert.ok(isInspectShortcut(key(k, { ctrlKey: true, shiftKey: true })));
    assert.ok(isInspectShortcut(key(k, { metaKey: true, altKey: true })));
  }
  assert.ok(isInspectShortcut(key("u", { ctrlKey: true })));
  assert.ok(isInspectShortcut(key("u", { metaKey: true, altKey: true })));
});
test("inspect shortcut guard leaves normal navigation and copy/paste keys alone", () => {
  for (const k of ["Tab", "ArrowDown", "Enter", "Escape", "F5", "i", "u"]) assert.equal(isInspectShortcut(key(k)), false);
  assert.equal(isInspectShortcut(key("c", { ctrlKey: true })), false);
  assert.equal(isInspectShortcut(key("v", { ctrlKey: true })), false);
  assert.equal(isInspectShortcut(key("c", { metaKey: true })), false);
});

test("returning to visible tab re-arms departure even when the browser omits focus", () => {
  const f = integrityFixture(); const stop = f.start();
  f.doc.hidden = true; f.doc.focused = false;
  f.dispatch(f.doc, "visibilitychange"); f.flush();
  f.doc.hidden = false; // Mobile/background browser may report no focus yet.
  f.dispatch(f.doc, "visibilitychange");
  f.doc.hidden = true; f.dispatch(f.doc, "visibilitychange"); f.flush();
  assert.deepEqual(f.events, ["PAGE_LEFT", "PAGE_LEFT"]);
  stop();
});

test("entering fullscreen again re-arms exit monitoring even without a focus event", () => {
  const f = integrityFixture(); f.doc.fullscreenElement = {}; const stop = f.start();
  f.doc.focused = false; f.doc.fullscreenElement = null;
  f.dispatch(f.doc, "fullscreenchange"); f.flush();
  f.doc.fullscreenElement = {}; f.dispatch(f.doc, "fullscreenchange");
  f.doc.fullscreenElement = null; f.dispatch(f.doc, "fullscreenchange"); f.flush();
  assert.deepEqual(f.events, ["FULLSCREEN_EXIT", "FULLSCREEN_EXIT"]);
  stop();
});
