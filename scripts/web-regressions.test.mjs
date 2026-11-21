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
