import { SkeletonHandoff } from "../../components/motion/SkeletonHandoff";
import { AnimatedToggle } from "../../components/motion/Controls";
import { TablePagination } from "../../components/common/TablePagination";
import { useListPage } from "../../hooks/useListPage";
import { AdminListFilters } from "./AdminListFilters";
import { homepageFilterOptions } from "./homepageFilterOptions";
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

const SESSIONS_PER_PAGE = 8;

const emptyForm = {
  programId: "",
  name: "",
  description: "",
  content: "",
  totalSessions: "",
  sessionContents: {} as Record<number, string>,
  examFormat: "",
  visibleOnHomepage: true,
};

const emptyFilters = { query: "", programId: "", homepage: "" };

export function CourseManagementPage() {
  const { showToast } = useToast();
  const confirm = useConfirm();
  const [filters, setFilters] = useState(emptyFilters);
  const [alreadyHasSessionCount, setAlreadyHasSessionCount] = useState(false);
  const [programs, setPrograms] = useState<Program[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [sessionPage, setSessionPage] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pendingActionId, setPendingActionId] = useState<number | null>(null);
  const [docsCourseId, setDocsCourseId] = useState<number | null>(null);
  const formFieldErrors = useFieldErrors();

  const sessionCount = Number(form.totalSessions);
  const validSessionCount = Number.isInteger(sessionCount) && sessionCount > 0 && sessionCount <= 2_147_483_647;
  const pageCount = validSessionCount ? Math.ceil(sessionCount / SESSIONS_PER_PAGE) : 0;
  const currentPage = Math.min(sessionPage, Math.max(0, pageCount - 1));
  const firstSession = currentPage * SESSIONS_PER_PAGE + 1;
  const lastSession = validSessionCount ? Math.min(firstSession + SESSIONS_PER_PAGE - 1, sessionCount) : 0;

  const programById = new Map(programs.map((p) => [p.id, p]));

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
    setAlreadyHasSessionCount(false);
    setForm(emptyForm);
    setSessionPage(0);
    formFieldErrors.clearAll();
    setIsFormOpen(true);
  }

  function openEditForm(course: Course) {
    setEditingId(course.id);
    setAlreadyHasSessionCount(course.totalSessions != null);
    setSessionPage(0);
    setForm({
      programId: String(course.programId),
      name: course.name,
      description: course.description ?? "",
      content: course.content ?? "",
      totalSessions: course.totalSessions?.toString() ?? "",
      sessionContents: course.sessionContents ?? {},
      examFormat: course.examFormat ?? "",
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
    if ((form.totalSessions || alreadyHasSessionCount) && !validSessionCount) {
      formFieldErrors.setError("totalSessions", "Số buổi học phải là số nguyên dương hợp lệ.");
      hasError = true;
    }
    if (hasError) return;

    setIsSubmitting(true);
    try {
      const payload = {
        programId,
        name: form.name,
        description: form.description || undefined,
        content: form.content.trim(),
        totalSessions: validSessionCount ? sessionCount : undefined,
        sessionContents: validSessionCount
          ? Object.fromEntries(Object.entries(form.sessionContents).filter(([session]) => Number(session) <= sessionCount))
          : undefined,
        examFormat: form.examFormat.trim(),
        visibleOnHomepage: form.visibleOnHomepage,
      };
      if (editingId) {
        await courseService.updateCourse(editingId, payload);
      } else {
        await courseService.createCourse(payload);
      }
      setIsFormOpen(false);
      coursePage.refresh();
      showToast(editingId ? "Đã cập nhật khoá học." : "Đã tạo khoá học mới.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleDelete(id: number) {
    const ok = await confirm({
      message: "Xoá khoá học này? Hành động không thể hoàn tác.",
      confirmText: "Xoá",
      requireHold: true,
      danger: true,
    });
    if (!ok) return;
    setPendingActionId(id);
    try {
      await courseService.deleteCourse(id);
      coursePage.refresh();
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

  const coursePage = useListPage<Course>("/courses/get-list-course", {
    query: filters.query.trim(),
    programId: filters.programId,
    visibleOnHomepage: filters.homepage ? String(filters.homepage === "visible") : "",
  });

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
            <div className="admin-form-grid admin-course-form-grid">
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
                <label htmlFor="course-sessions">Số buổi học</label>
                <input type="number" {...formFieldErrors.fieldProps("totalSessions", "course-sessions")} min={1} step={1} value={form.totalSessions}
                  onChange={(e) => {
                    setForm((f) => ({ ...f, totalSessions: e.target.value }));
                    formFieldErrors.clearError("totalSessions");
                  }} />
                {formFieldErrors.errors.totalSessions && (
                  <p className="field-error" id={formFieldErrors.errorId("totalSessions")}>{formFieldErrors.errors.totalSessions}</p>
                )}
              </div>
              <div className="admin-field">
                <label htmlFor="course-description">Mô tả khoá học</label>
                <textarea
                  id="course-description"
                  rows={4}
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                />
              </div>
              <div className="admin-field">
                <label htmlFor="course-content">Nội dung khóa học</label>
                <textarea id="course-content" rows={4} value={form.content}
                  onChange={(e) => setForm((f) => ({ ...f, content: e.target.value }))} />
              </div>
              <div className="admin-field">
                <label htmlFor="course-exam-format">Hình thức thi</label>
                <textarea id="course-exam-format" rows={4} value={form.examFormat}
                  onChange={(e) => setForm((f) => ({ ...f, examFormat: e.target.value }))} />
              </div>

              <div className="admin-field admin-course-visibility">
                <label className="admin-checkbox-label" htmlFor="course-visible">
                  <AnimatedToggle
                    id="course-visible"
                    type="checkbox"
                    checked={form.visibleOnHomepage}
                    onChange={(e) => setForm((f) => ({ ...f, visibleOnHomepage: e.target.checked }))}
                  />
                  Hiển thị trên trang chủ
                </label>
              </div>
            </div>

              {validSessionCount && (
                <fieldset className="admin-course-sessions">
                  <legend>Nội dung từng buổi học</legend>
                  {Object.entries(form.sessionContents).some(([session, content]) => Number(session) > sessionCount && content.trim()) && (
                    <p className="admin-hint">Khi lưu, nội dung của các buổi vượt quá số buổi mới sẽ bị xóa.</p>
                  )}
                  <div className="admin-course-session-grid">
                    {Array.from({ length: lastSession - firstSession + 1 }, (_, index) => {
                      const session = firstSession + index;
                      return (
                        <div className="admin-field" key={session}>
                          <label htmlFor={"course-session-" + session}>Buổi {session}</label>
                          <textarea id={"course-session-" + session} rows={3}
                            value={form.sessionContents[session] ?? ""}
                            onChange={(event) => {
                              const content = event.target.value;
                              setForm((current) => ({
                                ...current,
                                sessionContents: { ...current.sessionContents, [session]: content },
                              }));
                            }} />
                        </div>
                      );
                    })}
                  </div>
                  {pageCount > 1 && (
                    <div className="admin-course-sessions-nav">
                      <button type="button" className="admin-btn admin-btn--neutral" disabled={currentPage === 0}
                        onClick={() => setSessionPage(currentPage - 1)}>Trước</button>
                      <span aria-live="polite">Buổi {firstSession}–{lastSession} / {sessionCount}</span>
                      <button type="button" className="admin-btn admin-btn--neutral" disabled={currentPage === pageCount - 1}
                        onClick={() => setSessionPage(currentPage + 1)}>Tiếp</button>
                    </div>
                  )}
                </fieldset>
              )}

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
        <h2>Danh sách khoá học ({coursePage.total})</h2>
        <AdminListFilters label="Tìm theo tên khoá học" query={filters.query}
          onQueryChange={(query) => setFilters({ ...filters, query })}
          onReset={() => setFilters(emptyFilters)} count={coursePage.total}>
          <div className="admin-field">
            <label htmlFor="course-program">Chương trình đào tạo</label>
            <SearchableSelect id="course-program" aria-label="Chương trình đào tạo" placeholder="Tất cả chương trình"
              value={filters.programId} options={programs.map((program) => ({ value: String(program.id), label: program.name }))} ignoreAccents
              onChange={(programId) => setFilters({ ...filters, programId })} />
          </div>
          <div className="admin-field">
            <label htmlFor="course-homepage">Hiển thị trên trang chủ</label>
            <SearchableSelect id="course-homepage" aria-label="Hiển thị trên trang chủ" placeholder="Tất cả"
              value={filters.homepage} options={homepageFilterOptions}
              onChange={(homepage) => setFilters({ ...filters, homepage })} />
          </div>
        </AdminListFilters>
        <SkeletonHandoff loading={coursePage.loading} refreshing={coursePage.refreshing}>
          {coursePage.error ? (
            <button type="button" className="admin-btn admin-btn--neutral" onClick={coursePage.refresh}>Tải lại danh sách</button>
          ) : coursePage.total === 0 ? (
            <p className="admin-hint">Không có kết quả phù hợp.</p>
          ) : (
            <div className="admin-table-wrap">
              <DataTable className="admin-table admin-course-table" caption={<>Danh sách khoá học ({coursePage.total})</>}>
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
                  {coursePage.items.map((course) => (
                    <tr key={course.id}>
                      <td className="admin-table-cell--key">{course.name}</td>
                      <td className="admin-table-cell--key">{programById.get(course.programId)?.name ?? "—"}</td>
                      <td className="admin-course-description">{course.description || "—"}</td>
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
          )}
        </SkeletonHandoff>
        <TablePagination label="Phân trang khoá học" {...coursePage} />
      </section>

      {docsCourseId !== null && (
        <Modal title="Học liệu khoá học" onClose={() => setDocsCourseId(null)}>
          <DocumentList courseId={docsCourseId} canManage />
        </Modal>
      )}
    </div>
  );
}
