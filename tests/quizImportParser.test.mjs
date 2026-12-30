import test from "node:test";
import assert from "node:assert/strict";
import { parseQuizImport, appendQuestions } from "../src/utils/quizImportParser.ts";

test("accepts a fenced AI response and rows copied from two columns", () => {
  const { questions, total } = parseQuizImport("```text\n+ Q/a/b/2 :: Why / how\n+ Next/a/b/1\tReason\n```");
  assert.equal(total, 2);
  assert.deepEqual(questions.map(q => q.explanation), ["Why / how", "Reason"]);
  assert.equal(questions[0].choices[1].isCorrect, true);
});

test("strips list markers but preserves signed numbers", () => {
  const { questions } = parseQuizImport("+ One/a/b/1\n - Two/a/b/2\n• Three/a/b/1\n-5/a/b/1");
  assert.deepEqual(questions.map(q => q.questionText), ["One", "Two", "Three", "-5"]);
});

test("preserves escaped delimiters, blank lines and one-based answers", () => {
  const { questions, issues, total } = parseQuizImport(
    " 1\\/2? / half / third / 1 | a/b\r\n\r\nA\\|B/x/y/z/3\nQ/a/b/0",
  );
  assert.equal(total, 3);
  assert.equal(issues[0].line, 4);
  assert.equal(questions[0].questionText, "1/2?");
  assert.equal(questions[0].explanation, "a/b");
  assert.equal(questions[0].choices[0].choiceText, "half");
  assert.equal(questions[1].questionText, "A|B");
  assert.deepEqual(questions[1].choices.map(c => c.isCorrect), [false, false, true]);
});

test("rejects malformed rows and distinguishes duplicate warnings", () => {
  for (const row of ["/a/b/1", "Q/a/1", "Q/a//1", "Q/a/b/c", "Q/a/b/3",
    "Q/a/b/-1", "Q/a/b/1.5", "Q/a/b/2|" + "x".repeat(2001)]) {
    const { questions, issues } = parseQuizImport(row);
    assert.equal(questions.length, 0, row);
    assert.equal(issues[0].warning, false);
  }
  assert.equal(parseQuizImport("Q/a/a/1").issues[0].warning, true);
});

test("only replaces an empty initial draft", () => {
  const empty = { questionText: "", choices: [{ choiceText: "" }, { choiceText: "" }] };
  const { questions } = parseQuizImport("Question/yes/no/2");
  assert.deepEqual(appendQuestions([empty], questions), questions);
  const started = { ...empty, explanation: "Keep" };
  assert.deepEqual(appendQuestions([started], questions), [started, ...questions]);
});
