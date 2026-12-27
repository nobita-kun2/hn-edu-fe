import { SkeletonHandoff } from "../../components/motion/SkeletonHandoff";
import { AnimatedToggle } from "../../components/motion/Controls";
import { TablePagination } from "../../components/common/TablePagination";
import { useListPage } from "../../hooks/useListPage";
import { AdminListFilters } from "./AdminListFilters";
import { homepageFilterOptions } from "./homepageFilterOptions";
import { SearchableSelect } from "../../components/common/SearchableSelect";
import { DataTable } from "../../components/common/DataTable";
import { FormErrors } from "../../components/common/FormErrors";
import { useState, type FormEvent } from "react";
import { isAxiosError } from "axios";
import { useToast } from "../../hooks/useToast";
import { useConfirm } from "../../hooks/useConfirm";
import { useFieldErrors } from "../../hooks/useFieldErrors";
import { programService } from "../../services/programService";
import type { Program } from "../../types/program.types";
import { formatDateTime } from "../../utils/format";

const emptyForm = { name: "", description: "", visibleOnHomepage: true };

const emptyFilters = { query: "", homepage: "" };

export function ProgramManagementPage() {
  const { showToast } = useToast();
  const confirm = useConfirm();
  const [filters, setFilters] = useState(emptyFilters);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pendingActionId, setPendingActionId] = useState<number | null>(null);
  const formFieldErrors = useFieldErrors();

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
      programPage.refresh();
      showToast(editingId ? "Đã cập nhật chương trình đào tạo." : "Đã tạo chương trình đào tạo mới.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleDelete(id: number) {
    const ok = await confirm({
      message: "Xoá chương trình đào tạo này? Hành động không thể hoàn tác.",
      confirmText: "Xoá",
      requireHold: true,
      danger: true,
    });
    if (!ok) return;
    setPendingActionId(id);
    try {
      await programService.deleteProgram(id);
      programPage.refresh();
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

  const programPage = useListPage<Program>("/programs/get-list-program", {
    query: filters.query.trim(),
    visibleOnHomepage: filters.homepage ? String(filters.homepage === "visible") : "",
  });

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
            <div className="admin-form-grid admin-program-form-grid">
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
                <textarea
                  id="program-description"
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                />
              </div>

              <div className="admin-field">
                <label className="admin-checkbox-label" htmlFor="program-visible">
                  <AnimatedToggle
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
        <h2>Danh sách chương trình đào tạo ({programPage.total})</h2>
        <AdminListFilters label="Tìm theo tên chương trình" query={filters.query}
          onQueryChange={(query) => setFilters({ ...filters, query })}
          onReset={() => setFilters(emptyFilters)} count={programPage.total}>
          <div className="admin-field">
            <label htmlFor="program-homepage">Hiển thị trên trang chủ</label>
            <SearchableSelect id="program-homepage" aria-label="Hiển thị trên trang chủ" placeholder="Tất cả"
              value={filters.homepage} options={homepageFilterOptions}
              onChange={(homepage) => setFilters({ ...filters, homepage })} />
          </div>
        </AdminListFilters>
        <SkeletonHandoff loading={programPage.loading} refreshing={programPage.refreshing}>
          {programPage.error ? (
            <button type="button" className="admin-btn admin-btn--neutral" onClick={programPage.refresh}>Tải lại danh sách</button>
          ) : programPage.total === 0 ? (
            <p className="admin-hint">Không có kết quả phù hợp.</p>
          ) : (
            <div className="admin-table-wrap">
              <DataTable className="admin-table" caption={<>Danh sách chương trình đào tạo ({programPage.total})</>}>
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
                  {programPage.items.map((p) => (
                    <tr key={p.id}>
                      <td className="admin-table-cell--key">{p.name}</td>
                      <td className="admin-table-cell--wrap">{p.description || "—"}</td>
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
          )}
        </SkeletonHandoff>
        <TablePagination label="Phân trang chương trình đào tạo" {...programPage} />
      </section>
    </div>
  );
}
