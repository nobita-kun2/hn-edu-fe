import { DataTable } from "../../components/common/DataTable";
import { FormErrors } from "../../components/common/FormErrors";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { scheduleService } from "../../services/scheduleService";
import { DatePicker } from "../../components/common/DatePicker";
import { TimePicker } from "../../components/common/TimePicker";
import { LoadingIndicator } from "../../components/common/LoadingIndicator";
import { useToast } from "../../hooks/useToast";
import { useConfirm } from "../../hooks/useConfirm";
import { useFieldErrors } from "../../hooks/useFieldErrors";
import type { Schedule, SchedulePayload } from "../../types/class.types";
import { formatDate, formatTime, toIsoDate } from "../../utils/format";

const STATUS_LABEL: Record<string, string> = {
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

export function ScheduleManagementPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const confirm = useConfirm();
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [pendingRequests, setPendingRequests] = useState<Schedule[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [pendingActionId, setPendingActionId] = useState<number | null>(null);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState({ sessionDate: "", startTime: "", endTime: "", note: "" });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const formFieldErrors = useFieldErrors();

  const loadData = useCallback(async () => {
    try {
      const [upcoming, pending] = await Promise.all([
        scheduleService.getUpcoming(),
        scheduleService.getPending(),
      ]);
      setSchedules(upcoming);
      setPendingRequests(pending);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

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

  async function handleApprove(scheduleId: number) {
    setPendingActionId(scheduleId);
    try {
      await scheduleService.approve(scheduleId);
      await loadData();
      showToast("Đã duyệt lịch dạy.");
    } finally {
      setPendingActionId(null);
    }
  }

  async function handleReject(scheduleId: number) {
    const ok = await confirm({
      message: "Từ chối yêu cầu xếp lịch này?",
      confirmText: "Từ chối",
      danger: true,
    });
    if (!ok) return;
    setPendingActionId(scheduleId);
    try {
      await scheduleService.reject(scheduleId);
      await loadData();
      showToast("Đã từ chối lịch dạy.");
    } finally {
      setPendingActionId(null);
    }
  }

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

      <section className="admin-card">
        <h2>Lịch dạy chờ duyệt ({pendingRequests.length})</h2>
        {pendingRequests.length === 0 ? (
          <p className="admin-hint">Không có yêu cầu xếp lịch nào đang chờ duyệt.</p>
        ) : (
          <div className="admin-table-wrap">
            <DataTable className="admin-table admin-table--clickable admin-table--aligned" caption={<>Lịch dạy chờ duyệt ({pendingRequests.length})</>}>
              <colgroup>
                <col style={{ width: "20%" }} />
                <col style={{ width: "16%" }} />
                <col style={{ width: "16%" }} />
                <col style={{ width: "26%" }} />
                <col style={{ width: "22%" }} />
              </colgroup>
              <thead>
                <tr>
                  <th scope="col">Lớp</th>
                  <th scope="col">Ngày học</th>
                  <th scope="col">Giờ học</th>
                  <th scope="col">Ghi chú</th>
                  <th scope="col">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {pendingRequests.map((s) => (
                  <tr key={s.id} onClick={() => navigate(`/admin/classes/${s.classId}`)}>
                    <td>{s.className ?? `Lớp #${s.classId}`}</td>
                    <td>{formatDate(s.sessionDate)}</td>
                    <td className="num">
                      {formatTime(s.startTime)} - {formatTime(s.endTime)}
                    </td>
                    <td>{s.note || "—"}</td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <div className="admin-actions">
                        <button
                          type="button"
                          className="admin-btn admin-btn--success"
                          disabled={pendingActionId === s.id}
                          onClick={() => handleApprove(s.id)}
                        >
                          Duyệt
                        </button>
                        <button
                          type="button"
                          className="admin-btn admin-btn--danger"
                          disabled={pendingActionId === s.id}
                          onClick={() => handleReject(s.id)}
                        >
                          Từ chối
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

      <section className="admin-card">
        <h2>Lịch dạy sắp tới ({schedules.length})</h2>
        {schedules.length === 0 ? (
          <p className="admin-hint">Không có buổi dạy nào sắp tới.</p>
        ) : (
          <div className="admin-table-wrap">
            <DataTable className="admin-table admin-table--clickable admin-table--aligned" caption={<>Lịch dạy sắp tới ({schedules.length})</>}>
              <colgroup>
                <col style={{ width: "20%" }} />
                <col style={{ width: "16%" }} />
                <col style={{ width: "16%" }} />
                <col style={{ width: "26%" }} />
                <col style={{ width: "22%" }} />
              </colgroup>
              <thead>
                <tr>
                  <th scope="col">Lớp</th>
                  <th scope="col">Ngày học</th>
                  <th scope="col">Giờ học</th>
                  <th scope="col">Trạng thái</th>
                  <th scope="col">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {schedules.map((s) => (
                  <tr key={s.id} onClick={() => navigate(`/admin/classes/${s.classId}`)}>
                    <td>{s.className ?? `Lớp #${s.classId}`}</td>
                    <td>{formatDate(s.sessionDate)}</td>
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
                      {s.status === "SCHEDULED" && (
                        <div className="admin-actions">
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
                        </div>
                      )}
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
