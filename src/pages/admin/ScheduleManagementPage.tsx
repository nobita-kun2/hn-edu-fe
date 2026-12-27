import { SkeletonHandoff } from "../../components/motion/SkeletonHandoff";
import { RescheduleHistory } from "../../components/common/RescheduleHistory";
import { TablePagination } from "../../components/common/TablePagination";
import { useListPage } from "../../hooks/useListPage";
import { SearchableSelect } from "../../components/common/SearchableSelect";
import { DataTable } from "../../components/common/DataTable";
import { FormErrors } from "../../components/common/FormErrors";
import { Modal } from "../../components/common/Modal";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { scheduleService, type RescheduleRequest } from "../../services/scheduleService";
import { DatePicker } from "../../components/common/DatePicker";
import { TimePicker } from "../../components/common/TimePicker";
import { LoadingIndicator } from "../../components/common/LoadingIndicator";
import { useToast } from "../../hooks/useToast";
import { useConfirm } from "../../hooks/useConfirm";
import { useFieldErrors } from "../../hooks/useFieldErrors";
import type { Schedule, SchedulePayload, ScheduleStatus } from "../../types/class.types";
import { formatDate, formatTime, toIsoDate } from "../../utils/format";

const STATUS_LABEL: Record<ScheduleStatus, string> = {
  PENDING_APPROVAL: "Chờ duyệt",
  SCHEDULED: "Đã lên lịch",
  COMPLETED: "Đã hoàn thành",
  CANCELLED: "Đã huỷ",
  REJECTED: "Bị từ chối",
};

const STATUS_BADGE_CLASS: Record<string, string> = {
  PENDING_APPROVAL: "status-badge--warning",
  SCHEDULED: "status-badge--info",
  COMPLETED: "status-badge--success",
  CANCELLED: "status-badge--danger",
  REJECTED: "status-badge--danger",
};

const emptyFilters = { classId: "", teacherName: "", status: "" };

function slotLabel(slot: SchedulePayload) {
  return `${formatDate(slot.sessionDate)} · ${formatTime(slot.startTime)}–${formatTime(slot.endTime)}`;
}

export function ScheduleManagementPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const confirm = useConfirm();
  const [filters, setFilters] = useState(emptyFilters);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [rescheduleRequests, setRescheduleRequests] = useState<RescheduleRequest[]>([]);
  const [reviewing, setReviewing] = useState<number | null>(null);
  const [rejection, setRejection] = useState<{ request: RescheduleRequest; reason: string } | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [pendingActionId, setPendingActionId] = useState<number | null>(null);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState({ sessionDate: "", startTime: "", endTime: "", note: "" });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const formFieldErrors = useFieldErrors();

  const loadData = useCallback(async () => {
    try {
      const [scheduleList, reschedules] = await Promise.all([
        scheduleService.getAdminSchedules(),
        scheduleService.getRescheduleRequests(),
      ]);
      setSchedules(scheduleList);
      setRescheduleRequests(reschedules);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function approveReschedule(request: RescheduleRequest) {
    if (!await confirm({ message: `Đổi lịch lớp ${request.className} sang ${slotLabel(request.newSlot)}?`, confirmText: "Duyệt đổi lịch" })) return;
    setReviewing(request.id);
    try {
      await scheduleService.approveReschedule(request.id);
      await loadData();
      showToast("Đã duyệt và cập nhật lịch học.");
    } catch {
      // The API client displays the conflict or stale-schedule error.
    } finally {
      setReviewing(null);
    }
  }

  async function rejectReschedule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!rejection?.reason.trim()) return;
    setReviewing(rejection.request.id);
    try {
      await scheduleService.rejectReschedule(rejection.request.id, rejection.reason.trim());
      setRejection(null);
      await loadData();
      showToast("Đã từ chối đề xuất đổi lịch.");
    } catch {
      // Retain the reason for a retry.
    } finally {
      setReviewing(null);
    }
  }

  function openEditForm(schedule: Schedule) {
    setEditingId(schedule.id);
    setForm({
      sessionDate: toIsoDate(schedule.sessionDate),
      startTime: formatTime(schedule.startTime),
      endTime: formatTime(schedule.endTime),
      note: schedule.note ?? "",
    });
    formFieldErrors.clearAll();
  }

  async function handleFormSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editingId) return;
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
    if (hasError) return;

    setIsSubmitting(true);

    const payload: SchedulePayload = {
      sessionDate: form.sessionDate,
      startTime: form.startTime,
      endTime: form.endTime,
      note: form.note || undefined,
    };

    try {
      await scheduleService.reschedule(editingId, payload);
      setEditingId(null);
      await loadData();
      showToast("Đã dời lịch dạy.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleCancel(scheduleId: number) {
    const ok = await confirm({
      message: "Huỷ buổi dạy này? Hành động không thể hoàn tác.",
      confirmText: "Huỷ lịch",
      danger: true,
    });
    if (!ok) return;
    setPendingActionId(scheduleId);
    try {
      await scheduleService.cancel(scheduleId);
      await loadData();
      showToast("Đã huỷ lịch dạy.");
    } finally {
      setPendingActionId(null);
    }
  }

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

  const classes = new Map(schedules.map((schedule) => [String(schedule.classId), schedule.className ?? "Lớp #" + schedule.classId]));
  const teachers = new Set(schedules.flatMap((schedule) => schedule.teacherName ? [schedule.teacherName] : []));
  const classOptions = Array.from(classes, ([value, label]) => ({ value, label }))
    .sort((a, b) => a.label.localeCompare(b.label, "vi"));
  const teacherOptions = Array.from(teachers, (name) => ({ value: name, label: name }))
    .sort((a, b) => a.label.localeCompare(b.label, "vi"));
  const schedulePage = useListPage<Schedule>("/admin/schedules/get-list-schedule", filters, schedules);

  if (isLoading) {
    return (
      <div className="admin-page">
        <h1>Quản lý Lịch dạy</h1>
        <LoadingIndicator />
      </div>
    );
  }

  return (
    <div className="admin-page">
      <h1>Quản lý Lịch dạy</h1>
      <p className="admin-hint">
        Lịch dạy sắp tới trên toàn trung tâm. Để xếp lịch mới cho một lớp, vào{" "}
        <Link to="/admin/classes">Quản lý Lớp học</Link> rồi chọn "Xem lịch".
      </p>

      {editingId && (
        <section className="admin-card">
          <h2>Dời lịch dạy</h2>
          <form className="admin-form" onSubmit={handleFormSubmit} noValidate>
            <FormErrors {...formFieldErrors} />
            <div className="admin-form-grid">
              <div className="admin-field">
                <label htmlFor="resched-date">Ngày học</label>
                <DatePicker

                  value={form.sessionDate}
                  invalid={Boolean(formFieldErrors.errors.sessionDate)} {...formFieldErrors.fieldProps("sessionDate", "resched-date")}
                  onChange={(v) => {
                    setForm((f) => ({ ...f, sessionDate: v }));
                    formFieldErrors.clearError("sessionDate");
                  }}
                />

                {formFieldErrors.errors.sessionDate && <p id={formFieldErrors.errorId("sessionDate")} className="field-error">{formFieldErrors.errors.sessionDate}</p>}
              </div>
              <div className="admin-field">
                <label htmlFor="resched-start">Giờ bắt đầu</label>
                <TimePicker

                  value={form.startTime}
                  invalid={Boolean(formFieldErrors.errors.startTime)} {...formFieldErrors.fieldProps("startTime", "resched-start")}
                  onChange={(v) => {
                    setForm((f) => ({ ...f, startTime: v }));
                    formFieldErrors.clearError("startTime");
                  }}
                />

                {formFieldErrors.errors.startTime && <p id={formFieldErrors.errorId("startTime")} className="field-error">{formFieldErrors.errors.startTime}</p>}
              </div>
              <div className="admin-field">
                <label htmlFor="resched-end">Giờ kết thúc</label>
                <TimePicker

                  value={form.endTime}
                  invalid={Boolean(formFieldErrors.errors.endTime)} {...formFieldErrors.fieldProps("endTime", "resched-end")}
                  onChange={(v) => {
                    setForm((f) => ({ ...f, endTime: v }));
                    formFieldErrors.clearError("endTime");
                  }}
                />

                {formFieldErrors.errors.endTime && <p id={formFieldErrors.errorId("endTime")} className="field-error">{formFieldErrors.errors.endTime}</p>}
              </div>
              <div className="admin-field">
                <label htmlFor="resched-note">Ghi chú</label>
                <input
                  id="resched-note"
                  type="text"
                  value={form.note}
                  onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))}
                />
              </div>
            </div>

            <div className="admin-form-actions">
              <button className="admin-btn admin-btn--primary" type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Đang lưu..." : "Lưu"}
              </button>
              <button type="button" className="admin-btn admin-btn--neutral" onClick={() => setEditingId(null)}>
                Huỷ
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="admin-card" aria-labelledby="reschedule-requests-heading">
        <div className="admin-page-header"><h2 id="reschedule-requests-heading">Đề xuất đổi lịch ({rescheduleRequests.length})</h2><RescheduleHistory /></div>
        {rescheduleRequests.length === 0 ? <p className="admin-hint">Chưa có đề xuất đổi lịch chờ duyệt.</p> : (
          <DataTable className="admin-table" caption="Đề xuất đổi lịch đang chờ duyệt">
            <thead><tr>
              <th scope="col">Lớp / Giáo viên</th><th scope="col">Lịch hiện tại</th><th scope="col">Lịch đề xuất</th>
              <th scope="col">Lý do</th><th scope="col">Thao tác</th>
            </tr></thead>
            <tbody>{rescheduleRequests.map(request => (
              <tr key={request.id}>
                <td className="admin-table-cell--key admin-table-cell--wrap">
                  <Link to={`/admin/classes/${request.classId}`}>{request.className}</Link>
                  <p className="admin-hint">{request.teacherName}</p>
                </td>
                <td>{slotLabel(request.oldSlot)}</td>
                <td className="admin-table-cell--key">{slotLabel(request.newSlot)}</td>
                <td className="admin-table-cell--wrap">{request.reason}</td>
                <td><div className="admin-actions">
                  <button type="button" className="admin-btn admin-btn--success" disabled={reviewing !== null}
                    onClick={() => void approveReschedule(request)}>Duyệt đổi lịch</button>
                  <button type="button" className="admin-btn admin-btn--danger" disabled={reviewing !== null}
                    onClick={() => setRejection({ request, reason: "" })}>Từ chối</button>
                </div></td>
              </tr>
            ))}</tbody>
          </DataTable>
        )}
      </section>
      {rejection && (
        <Modal title="Từ chối đề xuất đổi lịch" dismissible={reviewing === null} onClose={() => setRejection(null)}>
          <form className="admin-form" onSubmit={rejectReschedule}>
            <p>{rejection.request.className} · {slotLabel(rejection.request.newSlot)}</p>
            <div className="admin-field">
              <label htmlFor="reschedule-reject-reason">Lý do từ chối</label>
              <textarea id="reschedule-reject-reason" rows={3} required maxLength={500} value={rejection.reason}
                onChange={event => setRejection({ ...rejection, reason: event.target.value })} />
            </div>
            <div className="admin-form-actions">
              <button type="submit" disabled={reviewing !== null || !rejection.reason.trim()}
                className="admin-btn admin-btn--danger">Từ chối đề xuất</button>
            </div>
          </form>
        </Modal>
      )}
      <section className="admin-card" aria-labelledby="schedule-list-heading">
        <h2 id="schedule-list-heading">Danh sách lịch dạy</h2>
        <div className="admin-form" role="search" aria-label="Tìm lịch dạy">
          <div className="admin-form-grid">
            <div className="admin-field">
              <label htmlFor="schedule-filter-class">Lớp</label>
              <SearchableSelect id="schedule-filter-class" aria-label="Lớp" placeholder="Tất cả lớp"
                value={filters.classId} options={classOptions} ignoreAccents
                onChange={(classId) => setFilters({ ...filters, classId })} />
            </div>
            <div className="admin-field">
              <label htmlFor="schedule-filter-teacher">Giáo viên</label>
              <SearchableSelect id="schedule-filter-teacher" aria-label="Giáo viên" placeholder="Tất cả giáo viên"
                value={filters.teacherName} options={teacherOptions} ignoreAccents
                onChange={(teacherName) => setFilters({ ...filters, teacherName })} />
            </div>
            <div className="admin-field">
              <label htmlFor="schedule-filter-status">Trạng thái</label>
              <SearchableSelect id="schedule-filter-status" aria-label="Trạng thái" placeholder="Tất cả trạng thái"
                value={filters.status} options={Object.entries(STATUS_LABEL).map(([value, label]) => ({ value, label }))}
                onChange={(status) => setFilters({ ...filters, status })} />
            </div>
          </div>
          <div className="admin-form-actions schedule-filter-actions">
            <button className="admin-btn admin-btn--neutral" type="button" onClick={() => setFilters(emptyFilters)}>
              Xoá bộ lọc
            </button>
            <p className="admin-hint" role="status">{schedulePage.total} buổi học</p>
          </div>
        </div>
        <SkeletonHandoff loading={schedulePage.loading} refreshing={schedulePage.refreshing}>
          {schedulePage.error ? (
            <button type="button" className="admin-btn admin-btn--neutral" onClick={schedulePage.refresh}>Tải lại danh sách</button>
          ) : schedulePage.total === 0 ? (
            <p className="admin-hint">Không có buổi học phù hợp.</p>
          ) : (
            <div className="admin-table-wrap">
              <DataTable className="admin-table admin-table--clickable admin-table--aligned" caption="Danh sách lịch dạy">
                <colgroup>
                  <col style={{ width: "24%" }} />
                  <col style={{ width: "16%" }} />
                  <col style={{ width: "12%" }} />
                  <col style={{ width: "13%" }} />
                  <col style={{ width: "13%" }} />
                  <col style={{ width: "22%" }} />
                </colgroup>
                <thead>
                  <tr>
                    <th scope="col">Lớp</th>
                    <th scope="col">Giáo viên</th>
                    <th scope="col" aria-sort="descending">Ngày học</th>
                    <th scope="col">Giờ học</th>
                    <th scope="col">Trạng thái</th>
                    <th scope="col">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {schedulePage.items.map((s) => (
                    <tr key={s.id} onClick={() => navigate(`/admin/classes/${s.classId}`)}>
                      <td className="admin-table-cell--key">{s.className ?? `Lớp #${s.classId}`}</td>
                      <td className="admin-table-cell--key admin-table-cell--wrap">{s.teacherName || "—"}</td>
                      <td className="admin-table-cell--key">{formatDate(s.sessionDate)}</td>
                      <td className="num">
                        {formatTime(s.startTime)} - {formatTime(s.endTime)}
                      </td>
                      <td>
                        <span className={`status-badge ${STATUS_BADGE_CLASS[s.status]}`}>
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                            <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" />
                          </svg>
                          {STATUS_LABEL[s.status]}
                        </span>
                      </td>
                      <td onClick={(e) => e.stopPropagation()}>
                        <div className="admin-actions">
                          {(s.status === "SCHEDULED" || s.status === "COMPLETED") && (
                            <Link className="admin-btn admin-btn--primary" to={`/admin/sessions/${s.id}`}>Chi tiết buổi học</Link>
                          )}
                          {s.status === "SCHEDULED" && <>
                            <button
                              type="button"
                              className="admin-btn admin-btn--neutral"
                              disabled={pendingActionId === s.id}
                              onClick={() => openEditForm(s)}
                            >
                              Dời lịch
                            </button>
                            <button
                              type="button"
                              className="admin-btn admin-btn--success"
                              disabled={pendingActionId === s.id}
                              onClick={() => handleComplete(s.id)}
                            >
                              Hoàn thành
                            </button>
                            <button
                              type="button"
                              className="admin-btn admin-btn--danger"
                              disabled={pendingActionId === s.id}
                              onClick={() => handleCancel(s.id)}
                            >
                              Huỷ
                            </button>
                          </>}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </DataTable>
            </div>
          )}
        </SkeletonHandoff>
        <TablePagination label="Phân trang lịch dạy" {...schedulePage} />
      </section>
    </div>
  );
}
