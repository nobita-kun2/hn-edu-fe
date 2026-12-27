import { DataTable } from "../../components/common/DataTable";
import { FormErrors } from "../../components/common/FormErrors";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { isAxiosError } from "axios";
import { LoadingIndicator } from "../../components/common/LoadingIndicator";
import { DatePicker } from "../../components/common/DatePicker";
import { SearchableSelect } from "../../components/common/SearchableSelect";
import { useToast } from "../../hooks/useToast";
import { useConfirm } from "../../hooks/useConfirm";
import { useFieldErrors } from "../../hooks/useFieldErrors";
import { classService } from "../../services/classService";
import { tuitionService } from "../../services/tuitionService";
import type { ClassEntity } from "../../types/class.types";
import type {
  CreateTuitionPaymentPayload,
  TuitionPayment,
  TuitionPaymentFilterParams,
  TuitionPaymentStatus,
  UpdateTuitionPaymentPayload,
} from "../../types/tuition.types";
import { digitsOnly, formatCurrency, formatDate, formatThousands, toIsoDate } from "../../utils/format";

const STATUS_LABEL: Record<TuitionPaymentStatus, string> = {
  PAID: "Đã thanh toán",
  PENDING: "Chờ thanh toán",
  OVERDUE: "Quá hạn",
};

const STATUS_BADGE_CLASS: Record<TuitionPaymentStatus, string> = {
  PAID: "status-badge--success",
  PENDING: "status-badge--warning",
  OVERDUE: "status-badge--danger",
};

const STATUS_OPTIONS = [
  { value: "PAID", label: "Đã thanh toán" },
  { value: "PENDING", label: "Chờ thanh toán" },
  { value: "OVERDUE", label: "Quá hạn" },
];

const emptyFilters = {
  classId: "",
  status: "" as TuitionPaymentStatus | "",
  period: "",
};

const emptyForm = {
  classId: "",
  period: "",
  amount: "",
  paymentDate: "",
  status: "PENDING" as TuitionPaymentStatus,
};

function getErrorMessage(err: unknown, fallback: string): string {
  return isAxiosError(err)
    ? ((err.response?.data as { message?: string; } | undefined)?.message ?? fallback)
    : fallback;
}

export function TuitionManagementPage() {
  const { showToast } = useToast();
  const confirm = useConfirm();
  const [classes, setClasses] = useState<ClassEntity[]>([]);
  const [payments, setPayments] = useState<TuitionPayment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [filters, setFilters] = useState(emptyFilters);
  const [isSearching, setIsSearching] = useState(false);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const formFieldErrors = useFieldErrors();
  const [pendingActionId, setPendingActionId] = useState<number | null>(null);

  function buildFilterParams(f: typeof filters): TuitionPaymentFilterParams {
    return {
      classId: f.classId ? Number(f.classId) : undefined,
      status: f.status || undefined,
      period: f.period || undefined,
    };
  }

  const loadData = useCallback(async () => {
    setLoadError(null);
    try {
      const [classList, paymentList] = await Promise.all([
        classService.getClasses(),
        tuitionService.getPayments(buildFilterParams(filters)),
      ]);
      setClasses(classList);
      setPayments(paymentList);
    } catch (err) {
      setLoadError(getErrorMessage(err, "Không tải được dữ liệu học phí. Vui lòng thử lại."));
    } finally {
      setIsLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters]);

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleSearch(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setIsSearching(true);
    try {
      setPayments(await tuitionService.getPayments(buildFilterParams(filters)));
    } finally {
      setIsSearching(false);
    }
  }

  async function handleResetFilters() {
    setFilters(emptyFilters);
    setIsSearching(true);
    try {
      setPayments(await tuitionService.getPayments());
    } finally {
      setIsSearching(false);
    }
  }

  function openCreateForm() {
    setEditingId(null);
    setForm(emptyForm);
    formFieldErrors.clearAll();
    setIsFormOpen(true);
  }

  function openEditForm(payment: TuitionPayment) {
    setEditingId(payment.id);
    setForm({
      classId: String(payment.classId),
      period: payment.period,
      amount: String(payment.amount),
      paymentDate: payment.paymentDate ? toIsoDate(payment.paymentDate) : "",
      status: payment.status,
    });
    formFieldErrors.clearAll();
    setIsFormOpen(true);
  }

  async function handleFormSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    formFieldErrors.clearAll();

    const classId = Number(form.classId);
    const amount = form.amount ? Number(form.amount) : undefined;

    let hasError = false;
    if (!editingId && !classId) {
      formFieldErrors.setError("classId", "Vui lòng chọn lớp.");
      hasError = true;
    }
    if (!form.period.trim()) {
      formFieldErrors.setError("period", "Vui lòng nhập kỳ thanh toán.");
      hasError = true;
    }
    if (editingId && (!form.amount || (amount ?? 0) <= 0)) {
      formFieldErrors.setError("amount", "Vui lòng nhập số tiền hợp lệ.");
      hasError = true;
    }
    if (hasError) return;

    setIsSubmitting(true);
    try {
      if (editingId) {
        const payload: UpdateTuitionPaymentPayload = {
          period: form.period,
          amount: amount as number,
          paymentDate: form.paymentDate ? formatDate(form.paymentDate) : undefined,
          status: form.status,
        };
        await tuitionService.updatePayment(editingId, payload);
        setIsFormOpen(false);
        await loadData();
        showToast("Đã cập nhật học phí.");
      } else {
        const payload: CreateTuitionPaymentPayload = { period: form.period, amount };
        const created = await tuitionService.createClassPayments(classId, payload);
        setIsFormOpen(false);
        await loadData();
        showToast(
          created.length > 0
            ? `Đã tạo ${created.length} bản ghi học phí mới.`
            : "Tất cả học viên trong lớp đã có bản ghi cho kỳ này.",
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleDelete(id: number) {
    const ok = await confirm({
      message: "Xoá bản ghi học phí này? Hành động này không thể hoàn tác.",
      confirmText: "Xoá",
      requireHold: true,
      danger: true,
    });
    if (!ok) return;
    setPendingActionId(id);
    try {
      await tuitionService.deletePayment(id);
      await loadData();
      showToast("Đã xoá bản ghi học phí.");
    } finally {
      setPendingActionId(null);
    }
  }

  if (isLoading) {
    return (
      <div className="admin-page">
        <h1>Quản lý Học phí</h1>
        <LoadingIndicator />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="admin-page">
        <h1>Quản lý Học phí</h1>
        <div className="admin-card">
          <p className="form-error" role="alert">
            {loadError}
          </p>
          <button type="button" className="admin-btn admin-btn--primary" onClick={loadData}>
            Thử lại
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-page">
      <div className="admin-page-header">
        <h1>Quản lý Học phí</h1>
        <button type="button" className="admin-btn admin-btn--primary" onClick={openCreateForm}>
          + Ghi nhận học phí
        </button>
      </div>

      <section className="admin-card">
        <h2>Tìm kiếm / Lọc</h2>
        <form className="admin-form" onSubmit={handleSearch}>
          <div className="admin-form-grid">
            <div className="admin-field">
              <label htmlFor="filter-class">Lớp học</label>
              <SearchableSelect
                id="filter-class"
                value={filters.classId}
                onChange={(v) => setFilters((f) => ({ ...f, classId: v }))}
                options={classes.map((c) => ({ value: String(c.id), label: c.name }))}
                placeholder="-- Tất cả lớp học --"
              />
            </div>

            <div className="admin-field">
              <label htmlFor="filter-status">Trạng thái</label>
              <SearchableSelect
                id="filter-status"
                value={filters.status}
                onChange={(v) => setFilters((f) => ({ ...f, status: v as TuitionPaymentStatus | "" }))}
                options={STATUS_OPTIONS}
                placeholder="-- Tất cả trạng thái --"
              />
            </div>

            <div className="admin-field">
              <label htmlFor="filter-period">Kỳ thanh toán</label>
              <input
                id="filter-period"
                type="text"
                placeholder="VD: Tháng 10/2026"
                value={filters.period}
                onChange={(e) => setFilters((f) => ({ ...f, period: e.target.value }))}
              />
            </div>
          </div>

          <div className="admin-form-actions admin-form-actions--center">
            <button className="admin-btn admin-btn--primary" type="submit" disabled={isSearching}>
              {isSearching ? "Đang tìm..." : "Tìm kiếm"}
            </button>
            <button
              type="button"
              className="admin-btn admin-btn--neutral"
              disabled={isSearching}
              onClick={handleResetFilters}
            >
              Xoá bộ lọc
            </button>
          </div>
        </form>
      </section>

      {isFormOpen && (
        <section className="admin-card">
          <h2>{editingId ? "Sửa học phí" : "Ghi nhận học phí mới"}</h2>
          <form className="admin-form" onSubmit={handleFormSubmit} noValidate>
            <FormErrors {...formFieldErrors} />
            <div className="admin-form-grid">
              {!editingId && (
                <div className="admin-field">
                  <label htmlFor="payment-class">Lớp học</label>
                  <SearchableSelect

                    value={form.classId}
                    invalid={Boolean(formFieldErrors.errors.classId)} {...formFieldErrors.fieldProps("classId", "payment-class")}
                    onChange={(v) => {
                      setForm((f) => ({ ...f, classId: v }));
                      formFieldErrors.clearError("classId");
                    }}
                    options={classes.map((c) => ({ value: String(c.id), label: c.name }))}
                    placeholder="-- Chọn lớp --"
                  />
                  <p className="admin-hint">
                    Sẽ tự động tạo bản ghi "Chờ thanh toán" cho mọi học viên đang học trong lớp, theo kỳ
                    nhập bên dưới. Học viên đã có bản ghi cho kỳ này sẽ được bỏ qua.
                  </p>

                  {formFieldErrors.errors.classId && <p id={formFieldErrors.errorId("classId")} className="field-error">{formFieldErrors.errors.classId}</p>}
                </div>
              )}

              <div className="admin-field">
                <label htmlFor="payment-period">Kỳ thanh toán</label>
                <input

                  type="text"
                  placeholder="VD: Tháng 10/2026"
                  value={form.period}
                  {...formFieldErrors.fieldProps("period", "payment-period")}
                  onChange={(e) => {
                    setForm((f) => ({ ...f, period: e.target.value }));
                    formFieldErrors.clearError("period");
                  }}
                  required />

                {formFieldErrors.errors.period && <p id={formFieldErrors.errorId("period")} className="field-error">{formFieldErrors.errors.period}</p>}
              </div>

              <div className="admin-field">
                <label htmlFor="payment-amount">Số tiền (VNĐ)</label>
                <input

                  type="text"
                  inputMode="numeric"
                  placeholder={editingId ? undefined : "Để trống = học phí của lớp"}
                  value={formatThousands(form.amount)}
                  {...formFieldErrors.fieldProps("amount", "payment-amount")}
                  onChange={(e) => {
                    setForm((f) => ({ ...f, amount: digitsOnly(e.target.value) }));
                    formFieldErrors.clearError("amount");
                  }}
                  required />

                {formFieldErrors.errors.amount && <p id={formFieldErrors.errorId("amount")} className="field-error">{formFieldErrors.errors.amount}</p>}
              </div>

              {editingId && (
                <>
                  <div className="admin-field">
                    <label htmlFor="payment-date">Ngày thanh toán</label>
                    <DatePicker
                      id="payment-date"
                      value={form.paymentDate}
                      onChange={(value) => setForm((f) => ({ ...f, paymentDate: value }))}
                    />
                  </div>

                  <div className="admin-field">
                    <label htmlFor="payment-status">Trạng thái</label>
                    <SearchableSelect
                      id="payment-status"
                      value={form.status}
                      onChange={(v) => setForm((f) => ({ ...f, status: v as TuitionPaymentStatus }))}
                      options={STATUS_OPTIONS}
                      placeholder="-- Chọn trạng thái --"
                    />
                  </div>
                </>
              )}
            </div>

            <div className="admin-form-actions">
              <button className="admin-btn admin-btn--primary" type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Đang lưu..." : "Lưu"}
              </button>
              <button
                type="button"
                className="admin-btn admin-btn--neutral"
                onClick={() => setIsFormOpen(false)}
              >
                Huỷ
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="admin-card">
        <h2>Danh sách học phí ({payments.length})</h2>
        <div className="admin-table-wrap">
          <DataTable className="admin-table" caption={<>Danh sách học phí ({payments.length})</>}>
            <thead>
              <tr>
                <th scope="col">Học viên</th>
                <th scope="col">Lớp</th>
                <th scope="col">Kỳ</th>
                <th scope="col">Số tiền</th>
                <th scope="col">Ngày thanh toán</th>
                <th scope="col">Trạng thái</th>
                <th scope="col">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {payments.map((p) => (
                <tr key={p.id}>
                  <td className="admin-table-cell--key">{p.studentName}</td>
                  <td className="admin-table-cell--key">{p.className}</td>
                  <td className="admin-table-cell--key">{p.period}</td>
                  <td className="num">{formatCurrency(p.amount)}</td>
                  <td>{p.paymentDate ? formatDate(p.paymentDate) : "—"}</td>
                  <td>
                    <span className={`status-badge ${STATUS_BADGE_CLASS[p.status]}`}>
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" />
                      </svg>
                      {STATUS_LABEL[p.status]}
                    </span>
                  </td>
                  <td>
                    <div className="admin-actions">
                      <button
                        type="button"
                        className="admin-btn admin-btn--neutral"
                        onClick={() => openEditForm(p)}
                      >
                        Sửa
                      </button>
                      <button
                        type="button"
                        className="admin-btn admin-btn--danger"
                        disabled={pendingActionId === p.id}
                        onClick={() => handleDelete(p.id)}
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
      </section>
    </div>
  );
}
