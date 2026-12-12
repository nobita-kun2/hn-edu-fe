import { DataTable } from "../../components/common/DataTable";
import { useCallback, useEffect, useState } from "react";
import { LoadingIndicator } from "../../components/common/LoadingIndicator";
import { SearchableSelect } from "../../components/common/SearchableSelect";
import { classService } from "../../services/classService";
import { quizService } from "../../services/quizService";
import type { ClassEntity } from "../../types/class.types";
import type { QuestionStat, Quiz, QuizSubmission } from "../../types/quiz.types";
import { formatDateTime } from "../../utils/format";

export function QuizResultsByClassPage() {
  const [classes, setClasses] = useState<ClassEntity[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<number | null>(null);
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [selectedQuizId, setSelectedQuizId] = useState<number | null>(null);
  const [submissions, setSubmissions] = useState<QuizSubmission[]>([]);
  const [statistics, setStatistics] = useState<QuestionStat[]>([]);

  const [isLoadingClasses, setIsLoadingClasses] = useState(true);
  const [isLoadingQuizzes, setIsLoadingQuizzes] = useState(false);
  const [isLoadingResults, setIsLoadingResults] = useState(false);

  useEffect(() => {
    classService
      .getMyClasses()
      .then((list) => {
        setClasses(list);
        if (list.length > 0) setSelectedClassId(list[0].id);
      })
      .finally(() => setIsLoadingClasses(false));
  }, []);

  const loadQuizzes = useCallback(async (classId: number) => {
    setIsLoadingQuizzes(true);
    setSelectedQuizId(null);
    setSubmissions([]);
    setStatistics([]);
    try {
      const list = await quizService.getQuizzesByClass(classId);
      setQuizzes(list);
      if (list.length > 0) setSelectedQuizId(list[0].id);
    } finally {
      setIsLoadingQuizzes(false);
    }
  }, []);

  useEffect(() => {
    if (selectedClassId !== null) loadQuizzes(selectedClassId);
  }, [selectedClassId, loadQuizzes]);

  const loadResults = useCallback(async (quizId: number) => {
    setIsLoadingResults(true);
    try {
      const [submissionList, statList] = await Promise.all([
        quizService.getSubmissions(quizId),
        quizService.getStatistics(quizId),
      ]);
      setSubmissions(submissionList);
      setStatistics(statList);
    } finally {
      setIsLoadingResults(false);
    }
  }, []);

  useEffect(() => {
    if (selectedQuizId !== null) loadResults(selectedQuizId);
  }, [selectedQuizId, loadResults]);

  if (isLoadingClasses) {
    return (
      <div className="admin-page">
        <h1>Kết quả Quiz theo lớp</h1>
        <LoadingIndicator />
      </div>
    );
  }

  return (
    <div className="admin-page">
      <h1>Kết quả Quiz theo lớp</h1>

      <section className="admin-card">
        <div className="admin-form-grid">
          <div className="admin-field">
            <label htmlFor="results-class">Lớp học</label>
            <SearchableSelect
              id="results-class"
              value={selectedClassId !== null ? String(selectedClassId) : ""}
              onChange={(v) => setSelectedClassId(v ? Number(v) : null)}
              options={classes.map((c) => ({ value: String(c.id), label: c.name }))}
              placeholder={classes.length === 0 ? "-- Bạn chưa được phân công lớp nào --" : "-- Chọn lớp --"}
            />
          </div>
          <div className="admin-field">
            <label htmlFor="results-quiz">Quiz</label>
            <SearchableSelect
              id="results-quiz"
              value={selectedQuizId !== null ? String(selectedQuizId) : ""}
              onChange={(v) => setSelectedQuizId(v ? Number(v) : null)}
              options={quizzes.map((q) => ({
                value: String(q.id),
                label: q.courseId ? `${q.title} (Khoá học)` : q.title,
              }))}
              placeholder={quizzes.length === 0 ? "-- Lớp chưa có quiz --" : "-- Chọn quiz --"}
              disabled={isLoadingQuizzes || quizzes.length === 0}
            />
          </div>
        </div>
      </section>

      {selectedQuizId !== null && (
        <>
          <section className="admin-card">
            <h2>Bài nộp ({submissions.length})</h2>
            {isLoadingResults ? (
              <LoadingIndicator />
            ) : submissions.length === 0 ? (
              <p className="admin-hint">Chưa có học viên nào nộp bài.</p>
            ) : (
              <div className="admin-table-wrap">
                <DataTable className="admin-table" caption={<>Bài nộp ({submissions.length})</>}>
                  <thead>
                    <tr>
                      <th scope="col">Học viên</th>
                      <th scope="col">Điểm</th>
                      <th scope="col">Số câu đúng</th>
                      <th scope="col">Nộp lúc</th>
                    </tr>
                  </thead>
                  <tbody>
                    {submissions.map((s) => (
                      <tr key={s.id}>
                        <td className="admin-table-cell--key">{s.studentName}</td>
                        <td className="num">{s.score}</td>
                        <td className="num">
                          {s.totalCorrect}/{s.totalQuestions}
                        </td>
                        <td>{formatDateTime(s.submittedAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </DataTable>
              </div>
            )}
          </section>

          <section className="admin-card">
            <h2>Thống kê theo câu hỏi</h2>
            {isLoadingResults ? (
              <LoadingIndicator />
            ) : statistics.length === 0 ? (
              <p className="admin-hint">Chưa có dữ liệu thống kê.</p>
            ) : (
              <div className="admin-table-wrap">
                <DataTable className="admin-table" caption={<>Thống kê theo câu hỏi</>}>
                  <thead>
                    <tr>
                      <th scope="col">Câu hỏi</th>
                      <th scope="col">Lượt nộp</th>
                      <th scope="col">Số đúng</th>
                      <th scope="col">Tỉ lệ đúng</th>
                    </tr>
                  </thead>
                  <tbody>
                    {statistics.map((stat) => (
                      <tr key={stat.questionId}>
                        <td className="admin-table-cell--key admin-table-cell--wrap">{stat.questionText}</td>
                        <td className="num">{stat.totalSubmissions}</td>
                        <td className="num">{stat.totalCorrect}</td>
                        <td className="num">{stat.correctPercentage.toFixed(1)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </DataTable>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
