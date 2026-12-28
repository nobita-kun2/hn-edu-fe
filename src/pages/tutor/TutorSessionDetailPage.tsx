import { ExpandableSearch } from "../../components/motion/Controls";
import { AnimatePresence } from "motion/react";
import { useAuth } from "../../hooks/useAuth";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { BackButton } from "../../components/common/BackButton";
import { DataTable } from "../../components/common/DataTable";
import { DocumentList } from "../../components/common/DocumentList";
import { LoadingIndicator } from "../../components/common/LoadingIndicator";
import { Modal } from "../../components/common/Modal";
import { useConfirm } from "../../hooks/useConfirm";
import { useToast } from "../../hooks/useToast";
import { quizService } from "../../services/quizService";
import { scheduleService } from "../../services/scheduleService";
import { sessionDetailService, type AttendanceStatus, type SessionDetail } from "../../services/sessionDetailService";
import type { Quiz } from "../../types/quiz.types";
import { formatDate, formatTime } from "../../utils/format";
import { QuizCreatePage } from "./QuizCreatePage";
import "./TutorSessionDetailPage.css";

const ATTENDANCE_LABELS = { PRESENT: "Có mặt", ABSENT: "Vắng", LATE: "Muộn" } as const;
const ATTENDANCE_OPTIONS = Object.entries(ATTENDANCE_LABELS) as [AttendanceStatus, string][];
const STATUS_LABELS = {
  SCHEDULED: "Đã lên lịch", COMPLETED: "Đã hoàn thành", PENDING_APPROVAL: "Chờ duyệt",
  CANCELLED: "Đã hủy", REJECTED: "Đã từ chối",
};
const SKILL_LABELS = { GRAMMAR: "Ngữ pháp", VOCABULARY: "Từ vựng", READING: "Đọc hiểu" };
const PAGE_SIZE = 10;

function minutesOfDay(time: string) {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

export function TutorSessionDetailPage() {
  const { scheduleId } = useParams();
  return <SessionWorkspace key={scheduleId} scheduleId={Number(scheduleId)} />;
}

function SessionWorkspace({ scheduleId }: { scheduleId: number }) {
  const { showToast } = useToast();
  const confirm = useConfirm();
  const [detail, setDetail] = useState<SessionDetail>();
  const [error, setError] = useState(false);
  const area = useAuth().user?.role === "ADMIN" ? "admin" : "tutor";
  const [editor, setEditor] = useState<{ quiz?: Quiz }>();
  const [busyQuiz, setBusyQuiz] = useState<number>();
  const [completing, setCompleting] = useState(false);

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      const data = await sessionDetailService.get(scheduleId, signal);
      if (!signal?.aborted) setDetail(data);
    } catch {
      if (!signal?.aborted) setError(true);
    }
  }, [scheduleId]);

  useEffect(() => {
    if (!Number.isSafeInteger(scheduleId) || scheduleId < 1) return;
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load, scheduleId]);

  async function editQuiz(id: number) {
    setBusyQuiz(id);
    try {
      setEditor({ quiz: await quizService.getQuizById(id) });
    } catch {
      // The API client displays the error.
    } finally {
      setBusyQuiz(undefined);
    }
  }

  async function deleteQuiz(id: number) {
    if (!await confirm({ message: "Xóa quiz của buổi học này?", confirmText: "Xóa", requireHold: true, danger: true })) return;
    setBusyQuiz(id);
    try {
      await quizService.deleteQuiz(id);
      await load();
      showToast("Đã xóa quiz.", "success");
    } catch {
      // The API client displays the error.
    } finally {
      setBusyQuiz(undefined);
    }
  }

  if (error || !Number.isSafeInteger(scheduleId) || scheduleId < 1) {
    return <div className="admin-page"><h1>Chi tiết buổi học</h1><p role="alert">Không thể mở buổi học. Kiểm tra lịch dạy hoặc quyền truy cập.</p></div>;
  }
  if (!detail) return <LoadingIndicator label="Đang tải buổi học…" />;
  const { schedule } = detail;

  async function completeSession() {
    if (completing || !await confirm({
      message: `Đánh dấu hoàn thành buổi học ngày ${formatDate(schedule.sessionDate)} của lớp ${schedule.className}?`,
      confirmText: "Hoàn thành",
    })) return;
    setCompleting(true);
    try {
      const updated = await scheduleService.complete(scheduleId);
      setDetail(current => current && {
        ...current, inProgress: false, schedule: { ...current.schedule, status: updated.status },
      });
      showToast("Đã đánh dấu buổi học hoàn thành.");
    } catch {
      showToast("Không thể hoàn thành buổi học. Vui lòng thử lại.", "error");
    } finally {
      setCompleting(false);
    }
  }

  return (
    <div className="admin-page session-workspace">
      <div>
        <BackButton to={`/${area}/classes/${schedule.classId}`} label="Quay về lịch dạy" />
        <div className="admin-page-header">
          <h1>Chi tiết buổi học</h1>
          {schedule.status === "SCHEDULED" && (
            <button type="button" className="admin-btn admin-btn--success" disabled={completing}
              onClick={() => void completeSession()}>
              {completing ? "Đang cập nhật…" : "Đánh dấu hoàn thành buổi học"}
            </button>
          )}
        </div>
      </div>
      <dl className="admin-card session-overview">
        <div><dt>Khóa học</dt><dd>{detail.courseName}</dd><dd>{schedule.className}</dd></div>
        <div><dt>Ngày học</dt><dd>{formatDate(schedule.sessionDate)}</dd></div>
        <div><dt>Giờ học</dt><dd>{formatTime(schedule.startTime)}–{formatTime(schedule.endTime)}</dd>
          <dd>{minutesOfDay(schedule.endTime) - minutesOfDay(schedule.startTime)} phút</dd></div>
        <div><dt>Giáo viên</dt><dd>{detail.teacherName || "Chưa phân công"}</dd></div>
        <div><dt>Trạng thái</dt><dd><span className={`status-badge ${detail.inProgress || schedule.status === "COMPLETED" ? "status-badge--success" : "status-badge--info"}`}>
          {detail.inProgress ? "Đang diễn ra" : STATUS_LABELS[schedule.status]}
        </span></dd></div>
      </dl>

      <div className="session-layout">
        <AttendancePanel detail={detail} />
        <div className="session-main-panels">
          <section className="admin-card session-panel">
            <h2>Nội dung và học liệu</h2>
            <LessonPanel key={detail.lessonNumber ?? "unlinked"} detail={detail}
              onSaved={area === "admin" ? () => void load() : undefined} />
            {schedule.note?.trim() && schedule.note.trim() !== detail.lessonContent?.trim() && (
              <p className="session-copy"><strong>Ghi chú:</strong> {schedule.note}</p>
            )}
            <DocumentList scheduleId={schedule.id} canManage={detail.editable} initialDocuments={detail.documents} />
          </section>
          <section className="admin-card session-panel">
            <div className="admin-page-header">
              <h2>Quiz buổi học ({detail.quizzes.length})</h2>
              {detail.editable && <button type="button" className="admin-btn admin-btn--primary" onClick={() => setEditor({})}>+ Thêm quiz</button>}
            </div>
            {detail.quizzes.length === 0 ? <p className="admin-hint">Buổi học chưa có quiz.</p> : (
              <ul className="session-quiz-list">
                {detail.quizzes.map(quiz => (
                  <li key={quiz.id}>
                    <div><strong>{quiz.title}</strong><p className="admin-hint">
                      {SKILL_LABELS[quiz.skillType]}{quiz.timeLimitMinutes ? ` · ${quiz.timeLimitMinutes} phút` : ""}
                    </p></div>
                    <div className="admin-actions">
                      <Link className="admin-btn admin-btn--neutral"
                        to={`/${area}/quizzes/results?classId=${schedule.classId}&quizId=${quiz.id}`}>
                        Xem kết quả
                      </Link>
                      {detail.editable && <>
                        <button type="button" className="admin-btn admin-btn--neutral" disabled={busyQuiz !== undefined}
                          onClick={() => void editQuiz(quiz.id)} aria-label={`Sửa quiz ${quiz.title}`}>Sửa</button>
                        <button type="button" className="admin-btn admin-btn--danger" disabled={busyQuiz !== undefined}
                          onClick={() => void deleteQuiz(quiz.id)} aria-label={`Xóa quiz ${quiz.title}`}>Xóa</button>
                      </>}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
      <AnimatePresence>
        {editor && (
          <Modal key="quiz-editor" slideIn closeOnBackdrop={!editor.quiz}
            title={editor.quiz ? "Sửa quiz buổi học" : "Thêm quiz buổi học"}
            className="session-quiz-drawer" onClose={() => setEditor(undefined)}>
            <QuizCreatePage sessionEditor={{
              classId: schedule.classId, scheduleId: schedule.id, quiz: editor.quiz,
              onClose: () => setEditor(undefined),
              onSaved: () => { setEditor(undefined); void load(); },
            }} />
          </Modal>
        )}
      </AnimatePresence>
    </div>
  );
}

function AttendancePanel({ detail }: { detail: SessionDetail }) {
  const { showToast } = useToast();
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [saved, setSaved] = useState<Record<number, AttendanceStatus>>({});
  const [draft, setDraft] = useState<Record<number, AttendanceStatus>>({});
  const [saving, setSaving] = useState(false);
  const getStatus = (student: SessionDetail["students"][number]) => draft[student.id] ?? saved[student.id] ?? student.status;
  const totals = { PRESENT: 0, ABSENT: 0, LATE: 0 };
  for (const student of detail.students) {
    const status = getStatus(student);
    if (status) totals[status]++;
  }
  const pending = detail.students.length - totals.PRESENT - totals.ABSENT - totals.LATE;
  const filtered = detail.students.filter(student => student.fullName.toLocaleLowerCase("vi").includes(query.trim().toLocaleLowerCase("vi")));
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount - 1);
  const displayed = filtered.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE);

  async function save() {
    setSaving(true);
    try {
      await sessionDetailService.saveAttendance(detail.schedule.id,
        Object.entries(draft).map(([id, status]) => ({ studentId: Number(id), status })));
      setSaved(current => ({ ...current, ...draft }));
      setDraft({});
      showToast("Đã lưu điểm danh.", "success");
    } catch {
      // Retain the draft for retry.
    } finally {
      setSaving(false);
    }
  }

  function markUnrecordedPresent() {
    const entries = detail.students.filter(student => !getStatus(student)).map(student => [student.id, "PRESENT"] as const);
    setDraft(current => ({ ...current, ...Object.fromEntries(entries) }));
  }

  return (
    <section className="admin-card session-panel">
      <h2>Điểm danh học viên</h2>
      <p className="session-attendance-summary">
        <span>Tổng <strong>{detail.students.length}</strong></span>
        {ATTENDANCE_OPTIONS.map(([status, label]) => <span key={status}>{label} <strong>{totals[status]}</strong></span>)}
        <span>Chưa điểm danh <strong>{pending}</strong></span>
      </p>
      {detail.students.length > 0 && (
        <div className="admin-field">
          <label htmlFor="session-student-search">Tìm học viên</label>
          <ExpandableSearch id="session-student-search" type="search" value={query}
            onChange={event => { setQuery(event.target.value); setPage(0); }} />
        </div>
      )}
      {displayed.length ? (
        <DataTable className="admin-table session-attendance-table" caption="Điểm danh theo học viên">
          <thead><tr><th scope="col">Họ tên</th><th scope="col">Trạng thái</th></tr></thead>
          <tbody>{displayed.map(student => (
            <tr key={student.id}>
              <th scope="row" className="admin-table-cell--key">{student.fullName}</th>
              <td>{detail.editable ? (
                <fieldset className="session-attendance-options" disabled={saving}>
                  <legend className="visually-hidden">Điểm danh {student.fullName}</legend>
                  {ATTENDANCE_OPTIONS.map(([status, label]) => (
                    <label key={status} className={`session-attendance-option session-attendance-option--${status.toLowerCase()}`}>
                      <input type="radio" name={`attendance-${student.id}`} checked={getStatus(student) === status}
                        onChange={() => setDraft(current => ({ ...current, [student.id]: status }))} />
                      {label}
                    </label>
                  ))}
                </fieldset>
              ) : (getStatus(student) ? ATTENDANCE_LABELS[getStatus(student)!] : "Chưa điểm danh")}</td>
            </tr>
          ))}</tbody>
        </DataTable>
      ) : <p className="admin-hint">{detail.students.length ? "Không có học viên phù hợp." : "Lớp chưa có học viên ghi danh."}</p>}
      {pageCount > 1 && (
        <div className="admin-actions session-pagination">
          <button type="button" className="admin-btn admin-btn--neutral" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>Trước</button>
          <span>Trang {currentPage + 1} / {pageCount}</span>
          <button type="button" className="admin-btn admin-btn--neutral" disabled={currentPage === pageCount - 1} onClick={() => setPage(currentPage + 1)}>Tiếp</button>
        </div>
      )}
      {detail.editable && detail.students.length > 0 && (
        <div className="session-attendance-actions">
          <button type="button" className="admin-btn admin-btn--neutral" disabled={saving || pending === 0}
            onClick={markUnrecordedPresent}>Đánh dấu có mặt cho người chưa điểm danh</button>
          <button type="button" className="admin-btn admin-btn--primary" disabled={saving || Object.keys(draft).length === 0}
            onClick={() => void save()}>{saving ? "Đang lưu…" : "Lưu điểm danh"}</button>
        </div>
      )}
    </section>
  );
}

function LessonPanel({ detail, onSaved }: { detail: SessionDetail; onSaved?: () => void }) {
  const { showToast } = useToast();
  const [value, setValue] = useState(detail.lessonNumber?.toString() ?? "");
  const [saving, setSaving] = useState(false);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    try {
      await sessionDetailService.setLessonNumber(detail.schedule.id, value ? Number(value) : null);
      onSaved?.();
      showToast("Đã cập nhật lộ trình buổi học.", "success");
    } catch {
      // The API client displays the error.
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="session-lesson">
      <h3>{detail.lessonNumber ? `Buổi ${detail.lessonNumber} trong lộ trình` : "Lộ trình khóa học"}</h3>
      <p className="session-copy">{detail.lessonContent
        || (detail.lessonNumber ? "Buổi này chưa có nội dung trong khóa học." : "Chưa gắn nội dung lộ trình.")}</p>
      {onSaved && detail.editable && detail.totalSessions && (
        <form className="session-lesson-form" onSubmit={save}>
          <div className="admin-field">
            <label htmlFor="session-lesson-number">Buổi tương ứng trong lộ trình</label>
            <input id="session-lesson-number" type="number" min={1} max={detail.totalSessions} step={1}
              value={value} onChange={event => setValue(event.target.value)} disabled={saving}
            />
          </div>
          <button type="submit" className="admin-btn admin-btn--neutral" disabled={saving || value === (detail.lessonNumber?.toString() ?? "")}>Lưu liên kết</button>
        </form>
      )}
    </div>
  );
}
