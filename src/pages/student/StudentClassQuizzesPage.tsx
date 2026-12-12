import { DataTable } from "../../components/common/DataTable";
import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { isAxiosError } from "axios";
import { LoadingIndicator } from "../../components/common/LoadingIndicator";
import { BackButton } from "../../components/common/BackButton";
import { classService } from "../../services/classService";
import { quizService } from "../../services/quizService";
import type { ClassEntity } from "../../types/class.types";
import type { Quiz, QuizSkillType } from "../../types/quiz.types";
import { formatDateTime } from "../../utils/format";

const SKILL_LABEL: Record<QuizSkillType, string> = {
  GRAMMAR: "Ngữ pháp",
  VOCABULARY: "Từ vựng",
  READING: "Đọc hiểu",
};

function getErrorMessage(err: unknown, fallback: string): string {
  return isAxiosError(err)
    ? ((err.response?.data as { message?: string; } | undefined)?.message ?? fallback)
    : fallback;
}

export function StudentClassQuizzesPage() {
  const { id } = useParams<{ id: string; }>();
  const classId = Number(id);

  const [cls, setCls] = useState<ClassEntity | null>(null);
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoadError(null);
    try {
      const [classDetail, quizList] = await Promise.all([
        classService.getClassById(classId),
        quizService.getQuizzesByClass(classId),
      ]);
      setCls(classDetail);
      setQuizzes(quizList);
    } catch (err) {
      setLoadError(getErrorMessage(err, "Không tải được danh sách quiz. Vui lòng thử lại."));
    } finally {
      setIsLoading(false);
    }
  }, [classId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (isLoading) {
    return (
      <div className="admin-page">
        <h1>Quiz</h1>
        <LoadingIndicator />
      </div>
    );
  }

  if (loadError || !cls) {
    return (
      <div className="admin-page">
        <BackButton />
        <h1>Quiz</h1>
        <div className="form-error" role="alert">
          {loadError ?? "Không tìm thấy lớp học."}
        </div>
      </div>
    );
  }

  return (
    <div className="admin-page">
      <div className="admin-page-header">
        <div>
          <BackButton />
          <h1>Quiz — {cls.name}</h1>
        </div>
      </div>

      <section className="admin-card">
        <h2>Danh sách quiz ({quizzes.length})</h2>
        {quizzes.length === 0 ? (
          <p className="admin-hint">Lớp này chưa có quiz nào.</p>
        ) : (
          <div className="admin-table-wrap">
            <DataTable className="admin-table" caption={<>Danh sách quiz ({quizzes.length})</>}>
              <thead>
                <tr>
                  <th scope="col">Tiêu đề</th>
                  <th scope="col">Phạm vi</th>
                  <th scope="col">Kỹ năng</th>
                  <th scope="col">Hạn nộp</th>
                  <th scope="col">Thời gian làm bài</th>
                  <th scope="col">Điểm</th>
                  <th scope="col">Trạng thái</th>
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
                    <td className="num">
                      {quiz.timeLimitMinutes ? `${quiz.timeLimitMinutes} phút` : "Không giới hạn"}
                    </td>
                    <td className="num">{quiz.submitted ? quiz.score : 0}/100</td>
                    <td>
                      <span className={`status-badge ${quiz.submitted ? "status-badge--success" : "status-badge--warning"}`}>
                        {quiz.submitted ? "Đã làm" : "Chưa làm"}
                      </span>
                    </td>
                    <td>
                      <Link
                        to={
                          quiz.submitted
                            ? `/student/quizzes/${quiz.id}/result`
                            : `/student/quizzes/${quiz.id}`
                        }
                        className="admin-btn admin-btn--primary"
                      >
                        {quiz.submitted ? "Xem bài làm" : "Vào làm bài"}
                      </Link>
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
