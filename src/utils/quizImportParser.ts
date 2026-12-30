export interface QuestionDraft {
  questionText: string;
  explanation?: string;
  choices: { choiceText: string; isCorrect: boolean }[];
}

function splitLine(line: string) {
  const fields: string[] = [];
  let text = "";
  let explaining = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === "\\" && ["/", "|", "\\"].includes(line[i + 1])) {
      text += line[++i];
    } else if (!explaining && fields.length >= 3 && /^\s*\d+\s*$/.test(text)
      && (line.startsWith("::", i) || char === "\t")) {
      fields.push(text.trim());
      text = "";
      explaining = true;
      if (char === ":") i++;
    } else if (!explaining && (char === "/" || char === "|")) {
      fields.push(text.trim());
      text = "";
      explaining = char === "|";
    } else {
      text += char;
    }
  }
  fields.push(text.trim());
  const explanation = explaining ? fields.pop() : undefined;
  return { fields, explanation };
}

export function parseQuizImport(input: string) {
  const questions: QuestionDraft[] = [];
  const issues: { line: number; message: string; warning: boolean }[] = [];
  let total = 0;
  input.split(/\r\n?|\n/).forEach((row, index) => {
    if (!row.trim() || /^```(?:text|plaintext|txt)?$/i.test(row.trim())) return;
    total++;
    const issue = (message: string, warning = false) => {
      issues.push({ line: index + 1, message, warning });
    };
    const { fields, explanation } = splitLine(row.replace(/^\s*[+•-]\s+/, ""));
    const questionText = fields.shift();
    const answer = fields.pop();
    if (!questionText) return issue("Thiếu nội dung câu hỏi.");
    if (!answer || !/^\d+$/.test(answer)) return issue("Cuối câu cần có số thứ tự đáp án đúng.");
    if (fields.length < 2) return issue("Cần ít nhất hai lựa chọn.");
    if (fields.includes("")) return issue("Lựa chọn " + (fields.indexOf("") + 1) + " đang trống.");
    const correct = Number(answer);
    if (correct < 1 || correct > fields.length) return issue("Đáp án phải từ 1 đến " + fields.length + ".");
    if (explanation && explanation.length > 2000) return issue("Giải thích vượt quá 2.000 ký tự.");
    if (new Set(fields).size !== fields.length) issue("Có lựa chọn trùng nhau.", true);
    questions.push({
      questionText, explanation: explanation || undefined,
      choices: fields.map((choiceText, i) => ({ choiceText, isCorrect: i + 1 === correct })),
    });
  });
  return { questions, issues, total };
}

export function appendQuestions(existing: QuestionDraft[], incoming: QuestionDraft[]) {
  const first = existing[0];
  if (existing.length === 1 && !first.questionText.trim() && !first.explanation?.trim()
      && first.choices.every(c => !c.choiceText.trim())) return incoming;
  return [...existing, ...incoming];
}
