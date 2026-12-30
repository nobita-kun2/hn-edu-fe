import { useEffect, useMemo, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { parseQuizImport, type QuestionDraft } from "../../utils/quizImportParser";
import "./QuizQuickImport.css";

const sample = `+ She ___ to school every day./go/goes/going/2 :: She đi với goes ở thì hiện tại đơn.
+ He ___ football yesterday./plays/played/play/2 :: Yesterday chỉ thời điểm trong quá khứ.`;
const prompt = String.raw`• Soạn 10 câu trắc nghiệm
• tiếng Anh B2
• về thì hiện tại hoàn thành

Mỗi câu có 4 lựa chọn khác nhau, một đáp án đúng và giải thích ngắn bằng tiếng Việt.
Viết mỗi câu trên một dòng riêng, bắt đầu bằng dấu cộng và một khoảng trắng theo mẫu sau:
+ Câu hỏi/A/B/C/D/2 :: Giải thích
Thay A, B, C, D bằng nội dung lựa chọn và 2 bằng số thứ tự đáp án đúng từ 1 đến 4. Viết \/ thay cho dấu / trong nội dung.
Chỉ trả về một khối mã Markdown dạng text chứa toàn bộ câu hỏi. Giữ nguyên dấu + đầu dòng và dùng hai dấu hai chấm (::) trước giải thích trên cùng dòng. Không dùng dấu gạch đứng, không tạo bảng, không chia cột, không đánh số câu hay thêm lời dẫn.`;

export function QuizQuickImport({ onCancel, onImport }: {
  onCancel: () => void;
  onImport: (questions: QuestionDraft[]) => void;
}) {
  const [text, setText] = useState("");
  const [preview, setPreview] = useState(false);
  const [notice, setNotice] = useState("");
  const [manual, setManual] = useState("");
  const input = useRef<HTMLTextAreaElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, [preview]);
  const reduced = useReducedMotion();
  const { questions, issues, total } = useMemo(() => parseQuizImport(text), [text]);
  const errors = total - questions.length;

  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setManual("");
      setNotice(value === prompt ? "Đã sao chép prompt tạo quiz B2." : "Đã sao chép mẫu.");
    } catch {
      setManual(value);
      setNotice("Hãy sao chép nội dung bên dưới.");
    }
  }

  function selectLine(line: number) {
    const lines = text.split("\n");
    const start = lines.slice(0, line - 1).reduce((n, s) => n + s.length + 1, 0);
    input.current?.focus();
    input.current?.setSelectionRange(start, start + lines[line - 1].length);
  }

  return (
    <motion.section className="quiz-import" key={String(preview)}
      initial={reduced ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 380, damping: 32 }}>
      <h3 tabIndex={-1} ref={heading}>
        {preview ? "Xem trước câu hỏi" : "Nhập nhanh câu hỏi"}
      </h3>
      {preview ? <>
        <p>Kiểm tra đáp án trước khi thêm vào bản nháp. Chỉ khi lưu quiz, câu hỏi mới được gửi lên hệ thống.</p>
        <div className="quiz-import-list" tabIndex={0}>
          {questions.map((q, i) => (
            <article key={i} className="quiz-question-card">
              <strong>{i + 1}. {q.questionText}</strong>
              <ol>{q.choices.map((c, j) => (
                <li key={j}>{c.choiceText} {c.isCorrect && <strong>· Đáp án đúng</strong>}</li>
              ))}</ol>
              {q.explanation && <p>{q.explanation}</p>}
            </article>
          ))}
        </div>
        <div className="quiz-import-actions">
          <button type="button" className="admin-btn admin-btn--neutral" onClick={() => setPreview(false)}>Chỉnh sửa</button>
          <button type="button" className="admin-btn admin-btn--primary" onClick={() => onImport(questions)}>Nhập {questions.length} câu hỏi</button>
        </div>
      </> : <>
        <p id="import-help">Mỗi dòng một câu, tối thiểu 2 lựa chọn. Số cuối là vị trí đáp án đúng, bắt đầu từ 1.</p>
        <details>
          <summary>Hướng dẫn và ví dụ</summary>
          <p>Thêm :: hoặc | trước giải thích nếu cần. Để viết dấu / hoặc | trong nội dung, dùng {"\\/"} hoặc {"\\|"}.</p>
          <pre>{sample}</pre>
        </details>
        <div className="quiz-import-actions">
          <button type="button" className="admin-btn admin-btn--neutral" onClick={() => copy(sample)}>Sao chép mẫu</button>
          <button type="button" className="admin-btn admin-btn--neutral" disabled={!!text.trim()} onClick={() => setText(sample)}>Dùng mẫu</button>
          <button type="button" className="admin-btn admin-btn--neutral" onClick={() => copy(prompt)}>Sao chép prompt AI</button>
        </div>
        <p role="status">{notice}</p>
        {manual && <textarea readOnly aria-label="Nội dung cần sao chép" onFocus={e => e.target.select()} value={manual} />}
        <div className="admin-field">
          <label htmlFor="import-text">Nội dung câu hỏi</label>
          <textarea ref={input} id="import-text" rows={8} spellCheck={false} value={text}
            aria-describedby="import-help import-summary" aria-invalid={errors > 0}
            placeholder="+ Câu hỏi/Lựa chọn 1/Lựa chọn 2/2 :: Giải thích"
            onChange={e => setText(e.target.value)} />
        </div>
        <p id="import-summary" role="status">Tổng {total} · Hợp lệ {questions.length} · Có lỗi {errors} · Cảnh báo {issues.length - errors}</p>
        {!!issues.length && <div className="quiz-import-issues">
          {issues.map(item => <button key={item.line} type="button" className={item.warning ? "" : "field-error"}
            onClick={() => selectLine(item.line)}>
            {item.warning ? "Cảnh báo" : "Lỗi"} dòng {item.line} — {item.message}
          </button>)}
        </div>}
        <div className="quiz-import-actions">
          <button type="button" className="admin-btn admin-btn--neutral" onClick={onCancel}>Huỷ nhập</button>
          <button type="button" className="admin-btn admin-btn--primary" disabled={!total || !!errors}
            onClick={() => setPreview(true)}>Xem trước câu hỏi</button>
        </div>
      </>}
    </motion.section>
  );
}
