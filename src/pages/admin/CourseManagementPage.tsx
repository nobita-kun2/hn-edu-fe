import { DataTable } from "../../components/common/DataTable";
import { FormErrors } from "../../components/common/FormErrors";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { isAxiosError } from "axios";
import { LoadingIndicator } from "../../components/common/LoadingIndicator";
import { SearchableSelect } from "../../components/common/SearchableSelect";
import { Modal } from "../../components/common/Modal";
import { DocumentList } from "../../components/common/DocumentList";
import { useToast } from "../../hooks/useToast";
import { useConfirm } from "../../hooks/useConfirm";
import { useFieldErrors } from "../../hooks/useFieldErrors";
import { courseService } from "../../services/courseService";
import { programService } from "../../services/programService";
import type { Course } from "../../types/course.types";
import type { Program } from "../../types/program.types";
import { formatDateTime } from "../../utils/format";

const emptyForm = {
  programId: "",
  name: "",
  description: "",
  visibleOnHomepage: true,
};

export function CourseManagementPage() {
  const { showToast } = useToast();
  const confirm = useConfirm();
  const [courses, setCourses] = useState<Course[]>([]);
  const [programs, setPrograms] = useState<Program[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pendingActionId, setPendingActionId] = useState<number | null>(null);
  const [docsCourseId, setDocsCourseId] = useState<number | null>(null);
  const formFieldErrors = useFieldErrors();

  const programById = new Map(programs.map((p) => [p.id, p]));

  const loadData = useCallback(async () => {
    try {
      const [courseList, programList] = await Promise.all([
        courseService.getCourses(),
        programService.getPrograms(),
      ]);
      setCourses(courseList);
      setPrograms(programList);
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

  function openEditForm(course: Course) {
    setEditingId(course.id);
    setForm({
      programId: String(course.programId),
      name: course.name,
      description: course.description ?? "",
      visibleOnHomepage: course.visibleOnHomepage,
    });
    formFieldErrors.clearAll();
    setIsFormOpen(true);
  }

  async function handleFormSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    formFieldErrors.clearAll();

    const programId = Number(form.programId);
    let hasError = false;
    if (!programId) {
      formFieldErrors.setError("programId", "Vui lòng chọn chương trình đào tạo.");
      hasError = true;
    }
    if (!form.name.trim()) {
      formFieldErrors.setError("name", "Vui lòng nhập tên khoá học.");
      hasError = true;
    }
    if (hasError) return;

    setIsSubmitting(true);
    try {
      const payload = {
        programId,
        name: form.name,
        description: form.description || undefined,
        visibleOnHomepage: form.visibleOnHomepage,
      };
      if (editingId) {
        await courseService.updateCourse(editingId, payload);
      } else {
        await courseService.createCourse(payload);
      }
      setIsFormOpen(false);
      await loadData();
      showToast(editingId ? "Đã cập nhật khoá học." : "Đã tạo khoá học mới.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleDelete(id: number) {
    const ok = await confirm({
      message: "Xoá khoá học này? Hành động không thể hoàn tác.",
      confirmText: "Xoá",
      danger: true,
    });
    if (!ok) return;
    setPendingActionId(id);
    try {
      await courseService.deleteCourse(id);
      await loadData();
      showToast("Đã xoá khoá học.");
    } catch (error) {
      // API messages are already announced by the shared response interceptor.
      if (!isAxiosError(error) || !error.response?.data?.message) {
        showToast("Không thể xoá khoá học. Vui lòng thử lại.", "error");
      }
    } finally {
      setPendingActionId(null);
    }
  }

  if (isLoading) {
    return (
      <div className="admin-page">
        <h1>Quản lý Khoá học</h1>
        <LoadingIndicator />
      </div>
    );
  }

  return (
    <div className="admin-page">
      <div className="admin-page-header">
        <h1>Quản lý Khoá học</h1>
        <button type="button" className="admin-btn admin-btn--primary" onClick={openCreateForm}>
          + Tạo khoá học
        </button>
      </div>

      {isFormOpen && (
        <section className="admin-card">
          <h2>{editingId ? "Sửa khoá học" : "Tạo khoá học mới"}</h2>
          <form className="admin-form" onSubmit={handleFormSubmit} noValidate>
            <FormErrors {...formFieldErrors} />
            <div className="admin-form-grid">
              <div className="admin-field">
                <label htmlFor="course-program">Chương trình đào tạo</label>
                <SearchableSelect

                  value={form.programId}
                  invalid={Boolean(formFieldErrors.errors.programId)} {...formFieldErrors.fieldProps("programId", "course-program")}
                  onChange={(v) => {
                    setForm((f) => ({ ...f, programId: v }));
                    formFieldErrors.clearError("programId");
                  }}
                  options={programs.map((p) => ({ value: String(p.id), label: p.name }))}
                  placeholder="-- Chọn chương trình --"
                />

                {formFieldErrors.errors.programId && <p id={formFieldErrors.errorId("programId")} className="field-error">{formFieldErrors.errors.programId}</p>}
              </div>

              <div className="admin-field">
                <label htmlFor="course-name">Tên khoá học</label>
                <input

                  type="text"
                  placeholder="VD: Movers - Khoá 12 tuần"
                  value={form.name}
                  {...formFieldErrors.fieldProps("name", "course-name")}
                  onChange={(e) => {
                    setForm((f) => ({ ...f, name: e.target.value }));
                    formFieldErrors.clearError("name");
                  }}
                  required />

                {formFieldErrors.errors.name && <p id={formFieldErrors.errorId("name")} className="field-error">{formFieldErrors.errors.name}</p>}
              </div>

              <div className="admin-field">
                <label htmlFor="course-description">Mô tả khoá học</label>
                <textarea
                  id="course-description"
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                />
              </div>

              <div className="admin-field">
                <label className="admin-checkbox-label" htmlFor="course-visible">
                  <input
                    id="course-visible"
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
        <h2>Danh sách khoá học ({courses.length})</h2>
        <div className="admin-table-wrap">
          <DataTable className="admin-table" caption={<>Danh sách khoá học ({courses.length})</>}>
            <thead>
              <tr>
                <th scope="col">Tên khoá học</th>
                <th scope="col">Chương trình</th>
                <th scope="col">Mô tả</th>
                <th scope="col">Lớp đang hoạt động</th>
                <th scope="col">Trang chủ</th>
                <th scope="col">Ngày tạo</th>
                <th scope="col">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {courses.map((course) => (
                <tr key={course.id}>
                  <td>{course.name}</td>
                  <td>{programById.get(course.programId)?.name ?? "—"}</td>
                  <td>{course.description || "—"}</td>
                  <td className="num">{course.activeClassCount}</td>
                  <td>
                    <span
                      className={`status-badge ${course.visibleOnHomepage ? "status-badge--success" : "status-badge--danger"}`}
                    >
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" />
                      </svg>
                      {course.visibleOnHomepage ? "Hiển thị" : "Đã ẩn"}
                    </span>
                  </td>
                  <td>{formatDateTime(course.createdAt)}</td>
                  <td>
                    <div className="admin-actions">
                      <button
                        type="button"
                        className="admin-btn admin-btn--neutral"
                        onClick={() => setDocsCourseId(course.id)}
                      >
                        Học liệu
                      </button>
                      <button
                        type="button"
                        className="admin-btn admin-btn--neutral"
                        onClick={() => openEditForm(course)}
                      >
                        Sửa
                      </button>
                      <button
                        type="button"
                        className="admin-btn admin-btn--danger"
                        disabled={pendingActionId === course.id}
                        onClick={() => handleDelete(course.id)}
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

      {docsCourseId !== null && (
        <Modal title="Học liệu khoá học" onClose={() => setDocsCourseId(null)}>
          <DocumentList courseId={docsCourseId} canManage />
        </Modal>
      )}
    </div>
  );
}
