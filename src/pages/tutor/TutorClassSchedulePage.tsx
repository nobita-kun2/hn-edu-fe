import { useFilteredTable } from "../../hooks/useFilteredTable";
import { normalizeSearch } from "../../utils/search";
import { TablePagination } from "../../components/common/TablePagination";
import { AdminListFilters } from "../admin/AdminListFilters";
import { RescheduleHistory } from "../../components/common/RescheduleHistory";
import { DataTable } from "../../components/common/DataTable";
import { FormErrors } from "../../components/common/FormErrors";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { isAxiosError } from "axios";
import { classService } from "../../services/classService";
import { scheduleService } from "../../services/scheduleService";
import { DatePicker } from "../../components/common/DatePicker";
import { TimePicker } from "../../components/common/TimePicker";
import { LoadingIndicator } from "../../components/common/LoadingIndicator";
import { DocumentList } from "../../components/common/DocumentList";
import { Modal } from "../../components/common/Modal";
import { BackButton } from "../../components/common/BackButton";
import { useToast } from "../../hooks/useToast";
import { useFieldErrors } from "../../hooks/useFieldErrors";
import type { ClassEntity, Schedule, SchedulePayload, ScheduleStatus } from "../../types/class.types";
import { formatCurrency, formatDate, formatTime, isScheduleInProgress, isScheduleUpcoming, toIsoDate } from "../../utils/format";

const STATUS_LABEL: Record<ScheduleStatus, string> = {
  PENDING_APPROVAL: "Chờ duyệt",
  SCHEDULED: "Đã lên lịch",
  COMPLETED: "Đã hoàn thành",
  CANCELLED: "Đã huỷ",
  REJECTED: "Bị từ chối",
};

const STATUS_BADGE_CLASS: Record<ScheduleStatus, string> = {
  PENDING_APPROVAL: "status-badge--warning",
  SCHEDULED: "status-badge--info",
  COMPLETED: "status-badge--success",
  CANCELLED: "status-badge--danger",
  REJECTED: "status-badge--danger",
};

function getErrorMessage(err: unknown, fallback: string): string {
  return isAxiosError(err)
    ? ((err.response?.data as { message?: string; } | undefined)?.message ?? fallback)
    : fallback;
}

const emptyForm = { sessionDate: "", startTime: "", endTime: "", reason: "" };

export function TutorClassSchedulePage() {
  const { showToast } = useToast();
  const { id } = useParams<{ id: string; }>();
  const classId = Number(id);

  const [cls, setCls] = useState<ClassEntity | null>(null);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pendingActionId, setPendingActionId] = useState<number | null>(null);
  const [docsScheduleId, setDocsScheduleId] = useState<number | null>(null);

  const [requestTarget, setRequestTarget] = useState<Schedule | null>(null);
  const [pendingRescheduleIds, setPendingRescheduleIds] = useState<Set<number>>(new Set());
  const [form, setForm] = useState(emptyForm);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const formFieldErrors = useFieldErrors();

  const loadData = useCallback(async () => {
    setLoadError(null);
    try {
      const [classDetail, classSchedules, reschedules] = await Promise.all([
        classService.getClassById(classId),
        scheduleService.getByClass(classId),
        scheduleService.getMyRescheduleRequests(classId),
      ]);
      setCls(classDetail);
      setSchedules(classSchedules);
      setPendingRescheduleIds(new Set(reschedules.map(request => request.scheduleId)));
    } catch (err) {
      setLoadError(getErrorMessage(err, "Không tải được thông tin lớp học. Vui lòng thử lại."));
    } finally {
      setIsLoading(false);
    }
  }, [classId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleComplete(scheduleId: number) {
    setPendingActionId(scheduleId);
    try {
      await scheduleService.complete(scheduleId);
      await loadData();
      showToast("Đã đánh dấu buổi học hoàn thành.");
    } finally {
      setPendingActionId(null);
    }
  }

  function openRequestForm(schedule: Schedule) {
    setForm({ sessionDate: toIsoDate(formatDate(schedule.sessionDate)), startTime: formatTime(schedule.startTime),
      endTime: formatTime(schedule.endTime), reason: "" });
    formFieldErrors.clearAll();
    setRequestTarget(schedule);
  }

  async function handleFormSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    formFieldErrors.clearAll();

    let hasError = false;
    if (!form.sessionDate) {
      formFieldErrors.setError("sessionDate", "Vui lòng chọn ngày học.");
      hasError = true;
    }
    if (!form.startTime) {
      formFieldErrors.setError("startTime", "Vui lòng chọn giờ bắt đầu.");
      hasError = true;
    }
    if (!form.endTime) {
      formFieldErrors.setError("endTime", "Vui lòng chọn giờ kết thúc.");
      hasError = true;
    }
    if (!form.reason.trim()) {
      formFieldErrors.setError("reason", "Vui lòng nhập lý do đổi lịch.");
      hasError = true;
    }
    if (form.startTime && form.endTime && form.startTime >= form.endTime) {
      formFieldErrors.setError("endTime", "Giờ kết thúc phải sau giờ bắt đầu.");
      hasError = true;
    }
    if (hasError || !requestTarget) return;

    setIsSubmitting(true);

    const payload: SchedulePayload & { reason: string } = {
      sessionDate: form.sessionDate,
      startTime: form.startTime,
      endTime: form.endTime,
      reason: form.reason.trim(),
    };

    try {
      await scheduleService.requestReschedule(requestTarget.id, payload);
      setRequestTarget(null);
      await loadData();
      showToast("Đã gửi đề xuất đổi lịch, chờ admin duyệt.");
    } catch {
      // The API client displays the error and the form retains the draft.
    } finally {
      setIsSubmitting(false);
    }
  }

  const schedulePage = useFilteredTable(schedules, { query: "" }, (s, { query }) => {
    const fields = [
      formatDate(s.sessionDate), formatTime(s.startTime), formatTime(s.endTime), s.note,
      STATUS_LABEL[s.status], pendingRescheduleIds.has(s.id) ? "Chờ duyệt đổi lịch" : "",
    ];
    return normalizeSearch(fields.join(" ")).includes(normalizeSearch(query));
  }, 5);

  if (isLoading) {
    return (
      <div className="admin-page">
        <h1>Lịch dạy</h1>
        <LoadingIndicator />
      </div>
    );
  }

  if (loadError || !cls) {
    return (
      <div className="admin-page">
        <BackButton />
        <h1>Lịch dạy</h1>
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
          <h1>{cls.name}</h1>
          <p className="admin-hint">
            Học phí: {formatCurrency(cls.tuitionFee)} · Sĩ số: {cls.currentStudents}/{cls.maxStudents}
          </p>
        </div>
        <Link to={`/tutor/quizzes/results?classId=${classId}`} className="admin-btn admin-btn--neutral">Tổng kết lớp</Link>
      </div>

      {requestTarget && (
        <Modal title="Đề xuất đổi lịch" dismissible={!isSubmitting} onClose={() => setRequestTarget(null)}>
          <p className="admin-hint">
            Lịch hiện tại: {formatDate(requestTarget.sessionDate)} · {formatTime(requestTarget.startTime)}–{formatTime(requestTarget.endTime)}.
            Ngày giờ chỉ thay đổi sau khi admin duyệt.
          </p>
          <form className="admin-form" onSubmit={handleFormSubmit} noValidate>
            <FormErrors {...formFieldErrors} />
            <div className="admin-form-grid">
              <div className="admin-field">
                <label htmlFor="req-schedule-date">Ngày học</label>
                <DatePicker

                  value={form.sessionDate}
                  invalid={Boolean(formFieldErrors.errors.sessionDate)} {...formFieldErrors.fieldProps("sessionDate", "req-schedule-date")}
                  onChange={(v) => {
                    setForm((f) => ({ ...f, sessionDate: v }));
                    formFieldErrors.clearError("sessionDate");
                  }}
                />

                {formFieldErrors.errors.sessionDate && <p id={formFieldErrors.errorId("sessionDate")} className="field-error">{formFieldErrors.errors.sessionDate}</p>}
              </div>
              <div className="admin-field">
                <label htmlFor="req-schedule-start">Giờ bắt đầu</label>
                <TimePicker

                  value={form.startTime}
                  invalid={Boolean(formFieldErrors.errors.startTime)} {...formFieldErrors.fieldProps("startTime", "req-schedule-start")}
                  onChange={(v) => {
                    setForm((f) => ({ ...f, startTime: v }));
                    formFieldErrors.clearError("startTime");
                  }}
                />

                {formFieldErrors.errors.startTime && <p id={formFieldErrors.errorId("startTime")} className="field-error">{formFieldErrors.errors.startTime}</p>}
              </div>
              <div className="admin-field">
                <label htmlFor="req-schedule-end">Giờ kết thúc</label>
                <TimePicker

                  value={form.endTime}
                  invalid={Boolean(formFieldErrors.errors.endTime)} {...formFieldErrors.fieldProps("endTime", "req-schedule-end")}
                  onChange={(v) => {
                    setForm((f) => ({ ...f, endTime: v }));
                    formFieldErrors.clearError("endTime");
                  }}
                />

                {formFieldErrors.errors.endTime && <p id={formFieldErrors.errorId("endTime")} className="field-error">{formFieldErrors.errors.endTime}</p>}
              </div>
            </div>
            <div className="admin-field">
              <label htmlFor="req-schedule-reason">Lý do đổi lịch</label>
              <textarea {...formFieldErrors.fieldProps("reason", "req-schedule-reason")} required
                rows={3} maxLength={500} value={form.reason} onChange={(event) => {
                  setForm(current => ({ ...current, reason: event.target.value }));
                  formFieldErrors.clearError("reason");
                }} />
              {formFieldErrors.errors.reason && <p id={formFieldErrors.errorId("reason")} className="field-error">{formFieldErrors.errors.reason}</p>}
            </div>

            <div className="admin-form-actions">
              <button className="admin-btn admin-btn--primary" type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Đang gửi..." : "Gửi yêu cầu"}
              </button>
              <button
                type="button"
                className="admin-btn admin-btn--neutral"
                disabled={isSubmitting} onClick={() => setRequestTarget(null)}
              >
                Huỷ
              </button>
            </div>
          </form>
        </Modal>
      )}

      <section className="admin-card">
        <div className="admin-page-header"><h2>Lịch dạy ({schedules.length})</h2><RescheduleHistory classId={classId} /></div>
        {schedules.length > 0 && (
          <AdminListFilters label="Tìm theo ngày, giờ, ghi chú hoặc trạng thái" query={schedulePage.filters.query}
            count={schedulePage.total} onQueryChange={query => schedulePage.change({ query })} onReset={schedulePage.reset} />
        )}
        {schedules.length === 0 ? (
          <p className="admin-hint">Lớp học chưa có buổi dạy nào được xếp lịch.</p>
        ) : schedulePage.total === 0 ? (
          <p className="admin-hint">Không tìm thấy buổi dạy phù hợp.</p>
        ) : (
          <div className="admin-table-wrap">
            <DataTable className="admin-table" caption={<>Lịch dạy ({schedules.length})</>}>
              <thead>
                <tr>
                  <th scope="col">Ngày học</th>
                  <th scope="col">Giờ học</th>
                  <th scope="col">Ghi chú</th>
                  <th scope="col">Trạng thái</th>
                  <th scope="col">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {schedulePage.items.map((s) => (
                  <tr key={s.id}>
                    <td className="admin-table-cell--key"><Link to={`/tutor/sessions/${s.id}`}>{formatDate(s.sessionDate)}</Link></td>
                    <td className="num">
                      {formatTime(s.startTime)} - {formatTime(s.endTime)}
                    </td>
                    <td>{s.note || "—"}</td>
                    <td>
                      <span className={`status-badge ${STATUS_BADGE_CLASS[s.status]}`}>
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                          <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" />
                        </svg>
                        {STATUS_LABEL[s.status]}
                      </span>
                      {pendingRescheduleIds.has(s.id) && (
                        <p className="status-badge status-badge--warning">Chờ duyệt đổi lịch</p>
                      )}
                    </td>
                    <td>
                      <div className="admin-actions">
                        <Link className="admin-btn admin-btn--primary" to={`/tutor/sessions/${s.id}`}>
                          {isScheduleInProgress(s) ? "Vào buổi học" : "Chi tiết buổi học"}
                        </Link>
                        <button
                          type="button"
                          className="admin-btn admin-btn--neutral"
                          onClick={() => setDocsScheduleId(s.id)}
                        >
                          Học liệu
                        </button>
                        {cls.status !== "CLOSED" && isScheduleUpcoming(s) && !pendingRescheduleIds.has(s.id) && (
                          <button type="button" className="admin-btn admin-btn--neutral" onClick={() => openRequestForm(s)}>
                            Đề xuất đổi lịch
                          </button>
                        )}
                        {s.status === "SCHEDULED" && (
                          <button
                            type="button"
                            className="admin-btn admin-btn--success"
                            disabled={pendingActionId === s.id}
                            onClick={() => handleComplete(s.id)}
                          >
                            Đánh dấu hoàn thành
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </DataTable>
          </div>
        )}
        {schedulePage.total > 0 && <TablePagination label="Phân trang lịch dạy" {...schedulePage.pagination} />}
      </section>

      <section className="admin-card">
        <h2>Học liệu chung của khóa học</h2>
        <DocumentList key={cls.courseId} courseId={cls.courseId} canManage={false} />
      </section>

      <section className="admin-card">
        <h2>Học liệu của lớp</h2>
        <DocumentList classId={classId} canManage />
      </section>

      {docsScheduleId !== null && (
        <Modal title="Học liệu buổi học" onClose={() => setDocsScheduleId(null)}>
          <DocumentList scheduleId={docsScheduleId} canManage />
        </Modal>
      )}
    </div>
  );
}
