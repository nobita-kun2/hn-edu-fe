import { DataTable } from "../../components/common/DataTable";
import { FormErrors } from "../../components/common/FormErrors";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { classService } from "../../services/classService";
import { courseService } from "../../services/courseService";
import { quizService } from "../../services/quizService";
import { SearchableSelect } from "../../components/common/SearchableSelect";
import { DatePicker } from "../../components/common/DatePicker";
import { TimePicker } from "../../components/common/TimePicker";
import { LoadingIndicator } from "../../components/common/LoadingIndicator";
import { useToast } from "../../hooks/useToast";
import { useConfirm } from "../../hooks/useConfirm";
import { useFieldErrors } from "../../hooks/useFieldErrors";
import { useAuth } from "../../hooks/useAuth";
import { ROLES } from "../../utils/constants";
import type { ClassEntity } from "../../types/class.types";
import type { Course } from "../../types/course.types";
import type { Quiz, QuizPayload, QuizSkillType } from "../../types/quiz.types";
import { formatDateTime, toIsoDateTime } from "../../utils/format";
import { QuizQuickImport } from "../../components/quiz/QuizQuickImport";
import { appendQuestions, type QuestionDraft } from "../../utils/quizImportParser";

const SKILL_LABEL: Record<QuizSkillType, string> = {
  GRAMMAR: "Ngữ pháp",
  VOCABULARY: "Từ vựng",
  READING: "Đọc hiểu",
};

type QuizScope = "CLASS" | "COURSE";

function emptyQuestion(): QuestionDraft {
  return {
    questionText: "",
    choices: [
      { choiceText: "", isCorrect: true },
      { choiceText: "", isCorrect: false },
    ],
  };
}

const emptyForm = {
  title: "",
  skillType: "GRAMMAR" as QuizSkillType,
  dueDate: "",
  dueTime: "",
  timeLimitMinutes: "",
  questions: [emptyQuestion()] as QuestionDraft[],
};

function quizDraft(quiz: Quiz) {
  const { date: datePart, time: timePart } = quiz.dueDate
    ? toIsoDateTime(quiz.dueDate)
    : { date: "", time: "" };
  return {
    title: quiz.title,
    skillType: quiz.skillType,
    dueDate: datePart,
    dueTime: timePart,
    timeLimitMinutes: quiz.timeLimitMinutes ? String(quiz.timeLimitMinutes) : "",
    questions: quiz.questions.map((q) => ({
      questionText: q.questionText,
      explanation: q.explanation ?? "",
      choices: q.choices.map((c) => ({ choiceText: c.choiceText, isCorrect: c.isCorrect })),
    })),
  };
}

interface SessionEditor {
  classId: number;
  scheduleId: number;
  quiz?: Quiz;
  onClose: () => void;
  onSaved: () => void;
}

export function QuizCreatePage({ sessionEditor }: { sessionEditor?: SessionEditor } = {}) {
  const isSessionEditor = Boolean(sessionEditor);
  const { user } = useAuth();
  const isAdmin = user?.role === ROLES.ADMIN;
  const { showToast } = useToast();
  const confirm = useConfirm();
  const [scope, setScope] = useState<QuizScope>("CLASS");
  const [classes, setClasses] = useState<ClassEntity[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<number | null>(sessionEditor?.classId ?? null);
  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<number | null>(null);
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [isLoadingClasses, setIsLoadingClasses] = useState(!isSessionEditor);
  const [isLoadingQuizzes, setIsLoadingQuizzes] = useState(false);

  const [isFormOpen, setIsFormOpen] = useState(isSessionEditor);
  const [editingId, setEditingId] = useState<number | null>(sessionEditor?.quiz?.id ?? null);
  const [form, setForm] = useState(() => sessionEditor?.quiz ? quizDraft(sessionEditor.quiz) : emptyForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pendingActionId, setPendingActionId] = useState<number | null>(null);
  const formFieldErrors = useFieldErrors();

  // Admin may create a course quiz for any course; a teacher only for courses
  // they actually teach a class of.
  const availableCourseIds = isAdmin
    ? new Set(courses.map((c) => c.id))
    : new Set(classes.map((c) => c.courseId));
  const availableCourses = courses.filter((c) => availableCourseIds.has(c.id));

  useEffect(() => {
    if (isSessionEditor) return;
    const classesPromise = isAdmin ? classService.getClasses() : classService.getMyClasses();
    Promise.all([classesPromise, courseService.getCourses()])
      .then(([classList, courseList]) => {
        setClasses(classList);
        setCourses(courseList);
        if (classList.length > 0) setSelectedClassId(classList[0].id);
        const scopedCourseIds = isAdmin
          ? new Set(courseList.map((c) => c.id))
          : new Set(classList.map((c) => c.courseId));
        const scopedCourses = courseList.filter((c) => scopedCourseIds.has(c.id));
        if (scopedCourses.length > 0) setSelectedCourseId(scopedCourses[0].id);
      })
      .finally(() => setIsLoadingClasses(false));
  }, [isAdmin, isSessionEditor]);

  const loadQuizzes = useCallback(async () => {
    const targetId = scope === "CLASS" ? selectedClassId : selectedCourseId;
    if (targetId === null) {
      setQuizzes([]);
      return;
    }
    setIsLoadingQuizzes(true);
    try {
      const list =
        scope === "CLASS"
          ? await quizService.getQuizzesByClass(targetId)
          : await quizService.getQuizzesByCourse(targetId);
      setQuizzes(list);
    } finally {
      setIsLoadingQuizzes(false);
    }
  }, [scope, selectedClassId, selectedCourseId]);

  useEffect(() => {
    if (isSessionEditor) return;
    loadQuizzes();
    setIsFormOpen(false);
  }, [isSessionEditor, loadQuizzes]);

  function openCreateForm() {
    setImporting(false);
    setEditingId(null);
    setForm(emptyForm);
    setFormError(null);
    formFieldErrors.clearAll();
    setIsFormOpen(true);
  }

  function openEditForm(quiz: Quiz) {
    setImporting(false);
    setEditingId(quiz.id);
    setForm(quizDraft(quiz));
    setFormError(null);
    formFieldErrors.clearAll();
    setIsFormOpen(true);
  }

  function addQuestion() {
    setForm((f) => ({ ...f, questions: [...f.questions, emptyQuestion()] }));
  }

  function removeQuestion(qIdx: number) {
    setForm((f) => ({ ...f, questions: f.questions.filter((_, i) => i !== qIdx) }));
  }

  function updateQuestionText(qIdx: number, text: string) {
    setForm((f) => ({
      ...f,
      questions: f.questions.map((q, i) => (i === qIdx ? { ...q, questionText: text } : q)),
    }));
  }

  function addChoice(qIdx: number) {
    setForm((f) => ({
      ...f,
      questions: f.questions.map((q, i) =>
        i === qIdx ? { ...q, choices: [...q.choices, { choiceText: "", isCorrect: false }] } : q,
      ),
    }));
  }

  function removeChoice(qIdx: number, cIdx: number) {
    setForm((f) => ({
      ...f,
      questions: f.questions.map((q, i) =>
        i === qIdx ? { ...q, choices: q.choices.filter((_, j) => j !== cIdx) } : q,
      ),
    }));
  }

  function updateChoiceText(qIdx: number, cIdx: number, text: string) {
    setForm((f) => ({
      ...f,
      questions: f.questions.map((q, i) =>
        i === qIdx
          ? { ...q, choices: q.choices.map((c, j) => (j === cIdx ? { ...c, choiceText: text } : c)) }
          : q,
      ),
    }));
  }

  function setCorrectChoice(qIdx: number, cIdx: number) {
    setForm((f) => ({
      ...f,
      questions: f.questions.map((q, i) =>
        i === qIdx
          ? { ...q, choices: q.choices.map((c, j) => ({ ...c, isCorrect: j === cIdx })) }
          : q,
      ),
    }));
  }

  async function handleFormSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);
    formFieldErrors.clearAll();

    let hasError = false;
    if (!form.title.trim()) {
      formFieldErrors.setError("title", "Vui lòng nhập tiêu đề quiz.");
      hasError = true;
    }
    form.questions.forEach((q, qIdx) => {
      if (!q.questionText.trim()) {
        formFieldErrors.setError(`question-${qIdx}`, "Vui lòng nhập nội dung câu hỏi.");
        hasError = true;
      }
      q.choices.forEach((c, cIdx) => {
        if (!c.choiceText.trim()) {
          formFieldErrors.setError(`choice-${qIdx}-${cIdx}`, "Vui lòng nhập nội dung lựa chọn.");
          hasError = true;
        }
      });
    });
    if (hasError) return;

    if (form.questions.length === 0) {
      setFormError("Quiz phải có ít nhất 1 câu hỏi.");
      return;
    }
    for (const q of form.questions) {
      if (q.choices.length < 2) {
        setFormError("Mỗi câu hỏi phải có ít nhất 2 lựa chọn.");
        return;
      }
      if (!q.choices.some((c) => c.isCorrect)) {
        setFormError("Mỗi câu hỏi phải có đúng 1 lựa chọn đúng.");
        return;
      }
    }

    if (!editingId && scope === "CLASS" && selectedClassId === null) return;
    if (!editingId && scope === "COURSE" && selectedCourseId === null) return;

    const payload: QuizPayload = {
      title: form.title,
      skillType: form.skillType,
      dueDate: form.dueDate ? `${form.dueDate}T${form.dueTime || "23:59"}:00` : undefined,
      timeLimitMinutes: form.timeLimitMinutes ? Number(form.timeLimitMinutes) : undefined,
      questions: form.questions.map((q) => ({
        questionText: q.questionText,
        explanation: q.explanation?.trim() || undefined,
        choices: q.choices.map((c) => ({ choiceText: c.choiceText, isCorrect: c.isCorrect })),
      })),
    };

    setIsSubmitting(true);
    try {
      if (editingId) {
        await quizService.updateQuiz(editingId, payload);
      } else if (scope === "CLASS") {
        await quizService.createQuiz(selectedClassId as number, payload, sessionEditor?.scheduleId);
      } else {
        await quizService.createQuizForCourse(selectedCourseId as number, payload);
      }
      if (sessionEditor) {
        sessionEditor.onSaved();
      } else {
        setIsFormOpen(false);
        await loadQuizzes();
      }
      showToast(editingId ? "Đã cập nhật quiz." : "Đã tạo quiz mới.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleDelete(quizId: number) {
    const ok = await confirm({
      message: "Xoá quiz này? Hành động không thể hoàn tác.",
      confirmText: "Xoá",
      requireHold: true,
      danger: true,
    });
    if (!ok) return;
    setPendingActionId(quizId);
    try {
      await quizService.deleteQuiz(quizId);
      await loadQuizzes();
      showToast("Đã xoá quiz.");
    } finally {
      setPendingActionId(null);
    }
  }

  const editor = importing ? (
    <QuizQuickImport onCancel={() => setImporting(false)} onImport={questions => {
      setForm(draft => ({ ...draft, questions: appendQuestions(draft.questions, questions) }));
      formFieldErrors.clearAll();
      setFormError(null);
      setImporting(false);
    }} />
  ) : (
    <form className="admin-form" onSubmit={handleFormSubmit} noValidate>
      <FormErrors {...formFieldErrors} />
      <div className="admin-form-grid">
        <div className="admin-field">
          <label htmlFor="quiz-title">Tiêu đề</label>
          <input

            type="text"
            value={form.title}
            {...formFieldErrors.fieldProps("title", "quiz-title")}
            onChange={(e) => {
              setForm((f) => ({ ...f, title: e.target.value }));
              formFieldErrors.clearError("title");
            }}
            required />

          {formFieldErrors.errors.title && <p id={formFieldErrors.errorId("title")} className="field-error">{formFieldErrors.errors.title}</p>}
        </div>
        <div className="admin-field">
          <label htmlFor="quiz-skill">Kỹ năng</label>
          <SearchableSelect
            id="quiz-skill"
            value={form.skillType}
            onChange={(v) => setForm((f) => ({ ...f, skillType: v as QuizSkillType }))}
            options={[
              { value: "GRAMMAR", label: "Ngữ pháp" },
              { value: "VOCABULARY", label: "Từ vựng" },
              { value: "READING", label: "Đọc hiểu" },
            ]}
            allowClear={false}
          />
        </div>
        <div className="admin-field">
          <label htmlFor="quiz-due-date">Hạn nộp (tuỳ chọn)</label>
          <DatePicker
            id="quiz-due-date"
            value={form.dueDate}
            onChange={(v) => setForm((f) => ({ ...f, dueDate: v }))}
          />
        </div>
        <div className="admin-field">
          <label htmlFor="quiz-due-time">Giờ hết hạn</label>
          <TimePicker
            id="quiz-due-time"
            value={form.dueTime}
            onChange={(v) => setForm((f) => ({ ...f, dueTime: v }))}
          />
        </div>
        <div className="admin-field">
          <label htmlFor="quiz-time-limit">Thời gian làm bài (phút, tuỳ chọn)</label>
          <input
            id="quiz-time-limit"
            type="number"
            min={1}
            value={form.timeLimitMinutes}
            onChange={(e) => setForm((f) => ({ ...f, timeLimitMinutes: e.target.value }))}
          />
        </div>
      </div>

      <div className="quiz-import-actions">
        <strong>Danh sách câu hỏi ({form.questions.length})</strong>
        <button type="button" className="admin-btn admin-btn--neutral" disabled={isSubmitting}
          onClick={() => setImporting(true)}>Nhập nhanh</button>
      </div>
      <div className="quiz-question-list" role="region" aria-label="Danh sách câu hỏi" tabIndex={0}>
        {form.questions.map((q, qIdx) => (
          <div className="quiz-question-card" key={qIdx}>
            <div className="quiz-question-card-header">
              <label htmlFor={`quiz-question-${qIdx}`}>Câu hỏi {qIdx + 1}</label>
              {form.questions.length > 1 && (
                <button
                  type="button"
                  className="admin-btn admin-btn--danger"
                  onClick={() => removeQuestion(qIdx)}
                >
                  Xoá câu hỏi
                </button>
              )}
            </div>
            <input

              type="text"
              placeholder="Nội dung câu hỏi"
              value={q.questionText}
              {...formFieldErrors.fieldProps(`question-${qIdx}`, `quiz-question-${qIdx}`)}
              onChange={(e) => {
                updateQuestionText(qIdx, e.target.value);
                formFieldErrors.clearError(`question-${qIdx}`);
              }}
              required />
            {formFieldErrors.errors[`question-${qIdx}`] && <p id={formFieldErrors.errorId(`question-${qIdx}`)} className="field-error">{formFieldErrors.errors[`question-${qIdx}`]}</p>}


            <div className="quiz-choice-list">
              {q.choices.map((c, cIdx) => (
                <div className="quiz-choice-row" key={cIdx}>
                  <input
                    type="radio"
                    name={`quiz-correct-${qIdx}`}
                    checked={c.isCorrect}
                    onChange={() => setCorrectChoice(qIdx, cIdx)}
                    aria-label={`Đáp án đúng cho câu ${qIdx + 1}`}
                  />
                  <input
                    type="text"
                    placeholder={`Lựa chọn ${cIdx + 1}`}
                    value={c.choiceText}
                    {...formFieldErrors.fieldProps(`choice-${qIdx}-${cIdx}`)}
                    onChange={(e) => {
                      updateChoiceText(qIdx, cIdx, e.target.value);
                      formFieldErrors.clearError(`choice-${qIdx}-${cIdx}`);
                    }}
                    required />
                  {formFieldErrors.errors[`choice-${qIdx}-${cIdx}`] && <p id={formFieldErrors.errorId(`choice-${qIdx}-${cIdx}`)} className="field-error">{formFieldErrors.errors[`choice-${qIdx}-${cIdx}`]}</p>}

                  {q.choices.length > 2 && (
                    <button
                      type="button"
                      className="admin-btn admin-btn--neutral"
                      onClick={() => removeChoice(qIdx, cIdx)}
                    >
                      Xoá
                    </button>
                  )}
                </div>
              ))}
              <button
                type="button"
                className="admin-btn admin-btn--neutral"
                onClick={() => addChoice(qIdx)}
              >
                + Thêm lựa chọn
              </button>
            </div>
            <div className="admin-field">
              <label htmlFor={`explanation-${qIdx}`}>Giải thích đáp án (sau khi nộp bài)</label>
              <textarea id={`explanation-${qIdx}`} rows={2} maxLength={2000}
                placeholder="Vì sao đáp án này đúng?" value={q.explanation ?? ""}
                onChange={(event) => {
                  const explanation = event.target.value;
                  setForm((draft) => ({ ...draft, questions: draft.questions.map((item, index) =>
                    index === qIdx ? { ...item, explanation } : item) }));
                }} />
            </div>
          </div>
        ))}
        <button type="button" className="admin-btn admin-btn--neutral" onClick={addQuestion}>
          + Thêm câu hỏi
        </button>
      </div>

      {formError && (
        <div className="form-error" role="alert">
          {formError}
        </div>
      )}

      <div className="admin-form-actions">
        <button className="admin-btn admin-btn--primary" type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Đang lưu..." : "Lưu"}
        </button>
        <button
          type="button"
          className="admin-btn admin-btn--neutral"
          onClick={sessionEditor?.onClose ?? (() => setIsFormOpen(false))}
        >
          Huỷ
        </button>
      </div>
    </form>
  );

  if (isSessionEditor) return editor;

  if (isLoadingClasses) {
    return (
      <div className="admin-page">
        <h1>Soạn Quiz</h1>
        <LoadingIndicator />
      </div>
    );
  }

  return (
    <div className="admin-page">
      <div className="admin-page-header">
        <h1>Soạn Quiz</h1>
        {((scope === "CLASS" && selectedClassId !== null) ||
          (scope === "COURSE" && selectedCourseId !== null)) && (
            <button type="button" className="admin-btn admin-btn--primary" onClick={openCreateForm}>
              + Tạo quiz mới
            </button>
          )}
      </div>

      <section className="admin-card">
        <div className="admin-form-grid">
          {isAdmin && (
            <div className="admin-field">
              <label htmlFor="quiz-scope">Phạm vi</label>
              <SearchableSelect
                id="quiz-scope"
                value={scope}
                onChange={(v) => setScope(v as QuizScope)}
                options={[
                  { value: "CLASS", label: "Theo lớp học" },
                  { value: "COURSE", label: "Theo khoá học" },
                ]}
                allowClear={false}
              />
            </div>
          )}
          {scope === "CLASS" ? (
            <div className="admin-field">
              <label htmlFor="quiz-class">Lớp học</label>
              <SearchableSelect
                id="quiz-class"
                value={selectedClassId !== null ? String(selectedClassId) : ""}
                onChange={(v) => setSelectedClassId(v ? Number(v) : null)}
                options={classes.map((c) => ({ value: String(c.id), label: c.name }))}
                placeholder={
                  classes.length === 0
                    ? isAdmin
                      ? "-- Chưa có lớp học nào --"
                      : "-- Bạn chưa được phân công lớp nào --"
                    : "-- Chọn lớp --"
                }
              />
            </div>
          ) : (
            <div className="admin-field">
              <label htmlFor="quiz-course">Khoá học</label>
              <SearchableSelect
                id="quiz-course"
                value={selectedCourseId !== null ? String(selectedCourseId) : ""}
                onChange={(v) => setSelectedCourseId(v ? Number(v) : null)}
                options={availableCourses.map((c) => ({ value: String(c.id), label: c.name }))}
                placeholder={availableCourses.length === 0 ? "-- Chưa có khoá học nào --" : "-- Chọn khoá học --"}
              />
            </div>
          )}
        </div>
        {scope === "COURSE" && (
          <p className="admin-hint">
            Quiz theo khoá học sẽ áp dụng cho tất cả các lớp thuộc khoá học này.
          </p>
        )}
      </section>

      {isFormOpen && (
        <section className="admin-card">
          <h2>{editingId ? "Sửa quiz" : "Tạo quiz mới"}</h2>
          {editor}
        </section>
      )}

      <section className="admin-card">
        <h2>Danh sách quiz ({quizzes.length})</h2>
        {isLoadingQuizzes ? (
          <LoadingIndicator />
        ) : quizzes.length === 0 ? (
          <p className="admin-hint">
            {scope === "CLASS" ? "Lớp này chưa có quiz nào." : "Khoá học này chưa có quiz nào."}
          </p>
        ) : (
          <div className="admin-table-wrap">
            <DataTable className="admin-table" caption={<>Danh sách quiz ({quizzes.length})</>}>
              <thead>
                <tr>
                  <th scope="col">Tiêu đề</th>
                  <th scope="col">Phạm vi</th>
                  <th scope="col">Kỹ năng</th>
                  <th scope="col">Hạn nộp</th>
                  <th scope="col">Số câu hỏi</th>
                  <th scope="col">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {quizzes.map((quiz) => (
                  <tr key={quiz.id}>
                    <td className="admin-table-cell--key">{quiz.title}</td>
                    <td>
                      <span className={`status-badge ${quiz.courseId ? "status-badge--info" : "status-badge--success"}`}>
                        {quiz.courseId ? "Khoá học" : "Lớp học"}
                      </span>
                    </td>
                    <td className="admin-table-cell--key">{SKILL_LABEL[quiz.skillType]}</td>
                    <td>{quiz.dueDate ? formatDateTime(quiz.dueDate) : "—"}</td>
                    <td className="num">{quiz.questions.length}</td>
                    <td>
                      <div className="admin-actions">
                        <button
                          type="button"
                          className="admin-btn admin-btn--neutral"
                          onClick={() => openEditForm(quiz)}
                        >
                          Sửa
                        </button>
                        <button
                          type="button"
                          className="admin-btn admin-btn--danger"
                          disabled={pendingActionId === quiz.id}
                          onClick={() => handleDelete(quiz.id)}
                        >
                          Xoá
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </DataTable>
          </div>
        )}
      </section>
    </div>
  );
}
