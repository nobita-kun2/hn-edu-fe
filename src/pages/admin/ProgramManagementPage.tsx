import { DataTable } from "../../components/common/DataTable";
import { FormErrors } from "../../components/common/FormErrors";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { isAxiosError } from "axios";
import { LoadingIndicator } from "../../components/common/LoadingIndicator";
import { useToast } from "../../hooks/useToast";
import { useConfirm } from "../../hooks/useConfirm";
import { useFieldErrors } from "../../hooks/useFieldErrors";
import { programService } from "../../services/programService";
import type { Program } from "../../types/program.types";
import { formatDateTime } from "../../utils/format";

const emptyForm = { name: "", description: "", visibleOnHomepage: true };

export function ProgramManagementPage() {
  const { showToast } = useToast();
  const confirm = useConfirm();
  const [programs, setPrograms] = useState<Program[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pendingActionId, setPendingActionId] = useState<number | null>(null);
  const formFieldErrors = useFieldErrors();

  const loadData = useCallback(async () => {
    try {
      setPrograms(await programService.getPrograms());
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function openCreateForm() {
    setEditingId(null);
    setForm(emptyForm);
    formFieldErrors.clearAll();
    setIsFormOpen(true);
  }

  function openEditForm(program: Program) {
    setEditingId(program.id);
    setForm({
      name: program.name,
      description: program.description ?? "",
      visibleOnHomepage: program.visibleOnHomepage,
    });
    formFieldErrors.clearAll();
    setIsFormOpen(true);
  }

  async function handleFormSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    formFieldErrors.clearAll();

    if (!form.name.trim()) {
      formFieldErrors.setError("name", "Vui lòng nhập tên chương trình.");
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        name: form.name,
        description: form.description || undefined,
        visibleOnHomepage: form.visibleOnHomepage,
      };
      if (editingId) {
        await programService.updateProgram(editingId, payload);
      } else {
        await programService.createProgram(payload);
      }
      setIsFormOpen(false);
      await loadData();
      showToast(editingId ? "Đã cập nhật chương trình đào tạo." : "Đã tạo chương trình đào tạo mới.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleDelete(id: number) {
    const ok = await confirm({
      message: "Xoá chương trình đào tạo này? Hành động không thể hoàn tác.",
      confirmText: "Xoá",
      danger: true,
    });
    if (!ok) return;
    setPendingActionId(id);
    try {
      await programService.deleteProgram(id);
      await loadData();
      showToast("Đã xoá chương trình đào tạo.");
    } catch (error) {
      // Keep the existing row when the backend rejects a dependent deletion.
      if (!isAxiosError(error) || !error.response?.data?.message) {
        showToast("Không thể xoá chương trình. Vui lòng thử lại.", "error");
      }
    } finally {
      setPendingActionId(null);
    }
  }

  if (isLoading) {
    return (
      <div className="admin-page">
        <h1>Quản lý Chương trình đào tạo</h1>
        <LoadingIndicator />
      </div>
    );
  }

  return (
    <div className="admin-page">
      <div className="admin-page-header">
        <h1>Quản lý Chương trình đào tạo</h1>
        <button type="button" className="admin-btn admin-btn--primary" onClick={openCreateForm}>
          + Tạo chương trình
        </button>
      </div>

      {isFormOpen && (
        <section className="admin-card">
          <h2>{editingId ? "Sửa chương trình đào tạo" : "Tạo chương trình đào tạo mới"}</h2>
          <form className="admin-form" onSubmit={handleFormSubmit} noValidate>
            <FormErrors {...formFieldErrors} />
            <div className="admin-form-grid">
              <div className="admin-field">
                <label htmlFor="program-name">Tên chương trình</label>
                <input

                  type="text"
                  placeholder="VD: Tiếng Anh Thiếu nhi"
                  value={form.name}
                  {...formFieldErrors.fieldProps("name", "program-name")}
                  onChange={(e) => {
                    setForm((f) => ({ ...f, name: e.target.value }));
                    formFieldErrors.clearError("name");
                  }}
                  required />

                {formFieldErrors.errors.name && <p id={formFieldErrors.errorId("name")} className="field-error">{formFieldErrors.errors.name}</p>}
              </div>

              <div className="admin-field">
                <label htmlFor="program-description">Mô tả</label>
                <input
                  id="program-description"
                  type="text"
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                />
              </div>

              <div className="admin-field">
                <label className="admin-checkbox-label" htmlFor="program-visible">
                  <input
                    id="program-visible"
                    type="checkbox"
                    checked={form.visibleOnHomepage}
                    onChange={(e) => setForm((f) => ({ ...f, visibleOnHomepage: e.target.checked }))}
                  />
                  Hiển thị trên trang chủ
                </label>
              </div>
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
        <h2>Danh sách chương trình đào tạo ({programs.length})</h2>
        <div className="admin-table-wrap">
          <DataTable className="admin-table" caption={<>Danh sách chương trình đào tạo ({programs.length})</>}>
            <thead>
              <tr>
                <th scope="col">Tên chương trình</th>
                <th scope="col">Mô tả</th>
                <th scope="col">Trang chủ</th>
                <th scope="col">Ngày tạo</th>
                <th scope="col">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {programs.map((p) => (
                <tr key={p.id}>
                  <td>{p.name}</td>
                  <td>{p.description || "—"}</td>
                  <td>
                    <span
                      className={`status-badge ${p.visibleOnHomepage ? "status-badge--success" : "status-badge--danger"}`}
                    >
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" />
                      </svg>
                      {p.visibleOnHomepage ? "Hiển thị" : "Đã ẩn"}
                    </span>
                  </td>
                  <td>{formatDateTime(p.createdAt)}</td>
                  <td>
                    <div className="admin-actions">
                      <button type="button" className="admin-btn admin-btn--neutral" onClick={() => openEditForm(p)}>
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
