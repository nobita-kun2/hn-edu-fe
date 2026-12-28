import { AnimatedToggle, ExpandableSearch } from "../../components/motion/Controls";
import { DataTable } from "../../components/common/DataTable";
import { FormErrors } from "../../components/common/FormErrors";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { isAxiosError, isCancel } from "axios";
import { Link, useNavigate } from "react-router-dom";
import { LoadingIndicator } from "../../components/common/LoadingIndicator";
import { DatePicker } from "../../components/common/DatePicker";
import { SearchableSelect } from "../../components/common/SearchableSelect";
import { useToast } from "../../hooks/useToast";
import { useConfirm } from "../../hooks/useConfirm";
import { useFieldErrors } from "../../hooks/useFieldErrors";
import { classService } from "../../services/classService";
import { courseService } from "../../services/courseService";
import { adminUserService } from "../../services/adminUserService";
import type { ClassEntity, ClassFilterParams, ClassStatus, CreateClassPayload } from "../../types/class.types";
import type { Course } from "../../types/course.types";
import type { AdminUserResponse } from "../../types/user.types";
import { digitsOnly, formatCurrency, formatDate, formatDateTime, formatThousands, toIsoDate } from "../../utils/format";

const emptyFilters = {
  name: "",
  teacherName: "",
  createdFrom: "",
  createdTo: "",
  courseId: "",
  status: "" as ClassStatus | "",
};

const emptyForm = {
  name: "",
  courseId: "",
  teacherId: "",
  tuitionFee: "",
  maxStudents: "",
  hasCertificate: false,
  visibleOnHomepage: true,
  status: "ACTIVE" as ClassStatus,
  openingDate: "",
};

const emptyAssignForm = {
  classId: "",
  studentUserId: "",
};

export function ClassManagementPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const confirm = useConfirm();
  const [classes, setClasses] = useState<ClassEntity[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [teachers, setTeachers] = useState<AdminUserResponse[]>([]);
  const [students, setStudents] = useState<AdminUserResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [assignForm, setAssignForm] = useState(emptyAssignForm);
  const [isAssigning, setIsAssigning] = useState<"enroll" | "drop" | null>(null);
  const [removeSelection, setRemoveSelection] = useState<Set<number>>(new Set());
  const assignFieldErrors = useFieldErrors();

  const [filters, setFilters] = useState(emptyFilters);
  const [dateFilterRevision, setDateFilterRevision] = useState(0);
  const [isSearching, setIsSearching] = useState(false);
  const searchRequest = useRef<AbortController | null>(null);
  useEffect(() => () => searchRequest.current?.abort(), []);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const formFieldErrors = useFieldErrors();
  const [pendingActionId, setPendingActionId] = useState<number | null>(null);

  const courseById = new Map(courses.map((c) => [c.id, c]));
  const selectedAssignClass = classes.find((c) => String(c.id) === assignForm.classId);
  const enrolledStudentIds = new Set((selectedAssignClass?.students ?? []).map((s) => s.id));
  const assignableStudents = students.filter((s) => !enrolledStudentIds.has(s.id));

  function buildFilterParams(f: typeof filters): ClassFilterParams {
    return {
      name: f.name || undefined,
      teacherName: f.teacherName || undefined,
      createdFrom: f.createdFrom || undefined,
      createdTo: f.createdTo || undefined,
      courseId: f.courseId ? Number(f.courseId) : undefined,
      status: f.status || undefined,
    };
  }

  const loadData = useCallback(async () => {
    try {
      const [classList, courseList, users] = await Promise.all([
        classService.getClasses(buildFilterParams(filters)),
        courseService.getCourses(),
        adminUserService.getUsers(),
      ]);
      setClasses(classList);
      setCourses(courseList);
      setTeachers(users.filter((u) => u.role === "TEACHER" && u.status === "ACTIVE"));
      setStudents(users.filter((u) => u.role === "STUDENT" && u.status === "ACTIVE"));
    } catch (error) {
      if (!isAxiosError(error) || !error.response?.data?.message) {
        showToast("Không tải được dữ liệu lớp. Vui lòng thử lại.", "error");
      }
    } finally {
      setIsLoading(false);
    }
  }, [filters, showToast]);

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleSearch(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    await searchClasses(buildFilterParams(filters));
  }

  async function handleResetFilters() {
    setFilters(emptyFilters);
    setDateFilterRevision((revision) => revision + 1);
    await searchClasses();
  }

  async function searchClasses(params?: ClassFilterParams) {
    searchRequest.current?.abort();
    const controller = new AbortController();
    searchRequest.current = controller;
    setIsSearching(true);
    try {
      const result = await classService.getClasses(params, controller.signal);
      if (!controller.signal.aborted) setClasses(result);
    } catch (error) {
      if (!isCancel(error) && (!isAxiosError(error) || !error.response?.data?.message)) {
        showToast("Không tải được danh sách lớp. Vui lòng thử lại.", "error");
      }
    } finally {
      if (searchRequest.current === controller && !controller.signal.aborted) setIsSearching(false);
    }
  }

  function openCreateForm() {
    setEditingId(null);
    setForm(emptyForm);
    formFieldErrors.clearAll();
    setIsFormOpen(true);
  }

  function openEditForm(cls: ClassEntity) {
    setEditingId(cls.id);
    setForm({
      name: cls.name,
      courseId: String(cls.courseId),
      teacherId: String(cls.teacherId),
      tuitionFee: String(cls.tuitionFee),
      maxStudents: String(cls.maxStudents),
      hasCertificate: cls.hasCertificate,
      visibleOnHomepage: cls.visibleOnHomepage,
      status: cls.status,
      openingDate: cls.openingDate ? toIsoDate(formatDate(cls.openingDate)) : "",
    });
    formFieldErrors.clearAll();
    setIsFormOpen(true);
  }

  async function handleFormSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    formFieldErrors.clearAll();

    const courseId = Number(form.courseId);
    const teacherId = Number(form.teacherId);
    const tuitionFee = Number(form.tuitionFee);
    const maxStudents = Number(form.maxStudents);

    let hasError = false;
    if (!form.name.trim()) {
      formFieldErrors.setError("name", "Vui lòng nhập tên lớp.");
      hasError = true;
    }
    if (!editingId && !courseId) {
      formFieldErrors.setError("courseId", "Vui lòng chọn khoá học.");
      hasError = true;
    }
    if (!teacherId) {
      formFieldErrors.setError("teacherId", "Vui lòng chọn giáo viên phụ trách.");
      hasError = true;
    }
    if (!form.tuitionFee || tuitionFee <= 0) {
      formFieldErrors.setError("tuitionFee", "Vui lòng nhập học phí hợp lệ.");
      hasError = true;
    }
    if (!form.maxStudents || maxStudents <= 0) {
      formFieldErrors.setError("maxStudents", "Vui lòng nhập sĩ số tối đa hợp lệ.");
      hasError = true;
    }
    if (form.status === "UPCOMING" && !form.openingDate) {
      formFieldErrors.setError("openingDate", "Vui lòng chọn ngày khai giảng.");
      hasError = true;
    }
    if (hasError) return;

    setIsSubmitting(true);
    try {
      if (editingId) {
        await classService.updateClass(editingId, {
          name: form.name,
          teacherId,
          tuitionFee,
          maxStudents,
          hasCertificate: form.hasCertificate,
          visibleOnHomepage: form.visibleOnHomepage,
          status: form.status,
          openingDate: form.status === "UPCOMING" ? formatDate(form.openingDate) : undefined,
        });
      } else {
        const payload: CreateClassPayload = {
          name: form.name,
          courseId,
          teacherId,
          tuitionFee,
          maxStudents,
          hasCertificate: form.hasCertificate,
          visibleOnHomepage: form.visibleOnHomepage,
          status: form.status,
          openingDate: form.status === "UPCOMING" ? formatDate(form.openingDate) : undefined,
        };
        await classService.createClass(payload);
      }
      setIsFormOpen(false);
      await loadData();
      showToast(editingId ? "Đã cập nhật lớp học." : "Đã tạo lớp học mới.");
    } catch (error) {
      if (isAxiosError(error) && error.response?.data?.code === "1089") {
        formFieldErrors.setError("openingDate", "Ngày khai giảng phải từ hôm nay trở đi.");
        return;
      }
      if (isAxiosError(error) && error.response?.data?.code === "1060") {
        formFieldErrors.setError("maxStudents", error.response.data.message);
        document.getElementById("class-max-students")?.focus();
      } else if (!isAxiosError(error) || !error.response?.data?.message) {
        showToast("Không thể lưu lớp học. Vui lòng thử lại.", "error");
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleClose(id: number) {
    const ok = await confirm({
      message: "Đóng lớp học này? Học viên sẽ không thể đăng ký thêm và hành động này không thể hoàn tác.",
      confirmText: "Đóng lớp",
      danger: true,
    });
    if (!ok) return;
    setPendingActionId(id);
    try {
      await classService.closeClass(id);
      await loadData();
      showToast("Đã đóng lớp học.");
    } finally {
      setPendingActionId(null);
    }
  }

  async function handleAssign(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    assignFieldErrors.clearAll();

    const classId = Number(assignForm.classId);
    const studentUserId = Number(assignForm.studentUserId);
    let hasError = false;
    if (!classId) {
      assignFieldErrors.setError("classId", "Vui lòng chọn lớp.");
      hasError = true;
    }
    if (!studentUserId) {
      assignFieldErrors.setError("studentUserId", "Vui lòng chọn học viên.");
      hasError = true;
    }
    if (hasError) return;

    setIsAssigning("enroll");
    try {
      await classService.adminEnroll(classId, studentUserId);
      await loadData();
      showToast("Đã gán học viên vào lớp.");
    } catch (error) {
      if (!isAxiosError(error) || !error.response?.data?.message) {
        showToast("Không thể thêm học viên. Vui lòng thử lại.", "error");
      }
    } finally {
      setIsAssigning(null);
    }
  }

  function toggleRemoveSelection(studentId: number) {
    setRemoveSelection((prev) => {
      const next = new Set(prev);
      if (next.has(studentId)) next.delete(studentId);
      else next.add(studentId);
      return next;
    });
  }

  async function handleUnassignSelected() {
    const classId = Number(assignForm.classId);
    if (!classId || removeSelection.size === 0) return;

    const ok = await confirm({
      message: `Gỡ ${removeSelection.size} học viên đã chọn khỏi lớp này?`,
      confirmText: "Gỡ khỏi lớp",
      requireHold: true,
      danger: true,
    });
    if (!ok) return;

    setIsAssigning("drop");
    try {
      await classService.adminDrop(classId, [...removeSelection]);
      await loadData();
      setRemoveSelection(new Set());
      showToast("Đã gỡ học viên khỏi lớp.");
    } finally {
      setIsAssigning(null);
    }
  }

  if (isLoading) {
    return (
      <div className="admin-page">
        <h1>Quản lý Lớp học</h1>
        <LoadingIndicator />
      </div>
    );
  }

  return (
    <div className="admin-page">
      <div className="admin-page-header">
        <h1>Quản lý Lớp học</h1>
        <button type="button" className="admin-btn admin-btn--primary" onClick={openCreateForm}>
          + Tạo lớp học
        </button>
      </div>

      <section className="admin-card">
        <h2>Tìm kiếm / Lọc</h2>
        <form className="admin-form" onSubmit={handleSearch}>
          <div className="admin-form-grid">
            <div className="admin-field">
              <label htmlFor="filter-name">Tên lớp</label>
              <ExpandableSearch
                id="filter-name"
                type="text"
                placeholder="Tìm theo tên lớp"
                value={filters.name}
                onChange={(e) => setFilters((f) => ({ ...f, name: e.target.value }))}
              />
            </div>

            <div className="admin-field">
              <label htmlFor="filter-teacher-name">Giáo viên</label>
              <ExpandableSearch
                id="filter-teacher-name"
                type="text"
                placeholder="Tìm theo tên giáo viên"
                value={filters.teacherName}
                onChange={(e) => setFilters((f) => ({ ...f, teacherName: e.target.value }))}
              />
            </div>

            <div className="admin-field">
              <label htmlFor="filter-created-from">Ngày tạo từ</label>
              <DatePicker
                key={"from-" + dateFilterRevision}
                id="filter-created-from"
                value={filters.createdFrom}
                onChange={(value) => setFilters((f) => ({ ...f, createdFrom: value }))}
              />
            </div>

            <div className="admin-field">
              <label htmlFor="filter-created-to">Ngày tạo đến</label>
              <DatePicker
                key={"to-" + dateFilterRevision}
                id="filter-created-to"
                value={filters.createdTo}
                onChange={(value) => setFilters((f) => ({ ...f, createdTo: value }))}
                min={filters.createdFrom || undefined}
              />
            </div>

            <div className="admin-field">
              <label htmlFor="filter-course">Khoá học</label>
              <SearchableSelect
                id="filter-course"
                value={filters.courseId}
                onChange={(v) => setFilters((f) => ({ ...f, courseId: v }))}
                options={courses.map((c) => ({ value: String(c.id), label: c.name }))}
                placeholder="-- Tất cả khoá học --"
              />
            </div>

            <div className="admin-field">
              <label htmlFor="filter-status">Trạng thái</label>
              <SearchableSelect
                id="filter-status"
                value={filters.status}
                onChange={(v) => setFilters((f) => ({ ...f, status: v as ClassStatus | "" }))}
                options={[
                  { value: "ACTIVE", label: "Đang mở" },
                  { value: "UPCOMING", label: "Chuẩn bị khai giảng" },
                  { value: "CLOSED", label: "Đã đóng" },
                ]}
                placeholder="-- Tất cả trạng thái --"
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
          <h2>{editingId ? "Sửa lớp học" : "Tạo lớp học mới"}</h2>
          <form className="admin-form class-editor" onSubmit={handleFormSubmit} noValidate>
            <FormErrors {...formFieldErrors} />
            <div className="class-editor-fields">
              <div className="admin-field">
                <label htmlFor="class-name">Tên lớp</label>
                <input

                  type="text"
                  value={form.name}
                  {...formFieldErrors.fieldProps("name", "class-name")}
                  onChange={(e) => {
                    setForm((f) => ({ ...f, name: e.target.value }));
                    formFieldErrors.clearError("name");
                  }}
                  required />

                {formFieldErrors.errors.name && <p id={formFieldErrors.errorId("name")} className="field-error">{formFieldErrors.errors.name}</p>}
              </div>

              <div className="admin-field">
                <label htmlFor="class-course">Khoá học</label>
                <SearchableSelect

                  value={form.courseId}
                  disabled={!!editingId}
                  invalid={Boolean(formFieldErrors.errors.courseId)} {...formFieldErrors.fieldProps("courseId", "class-course")}
                  onChange={(v) => {
                    setForm((f) => ({ ...f, courseId: v }));
                    formFieldErrors.clearError("courseId");
                  }}
                  options={courses.map((c) => ({ value: String(c.id), label: c.name }))}
                  placeholder="-- Chọn khoá học --"
                />
                {editingId && (
                  <p className="admin-hint">Không thể đổi khoá học của lớp đã tạo.</p>
                )}

                {formFieldErrors.errors.courseId && <p id={formFieldErrors.errorId("courseId")} className="field-error">{formFieldErrors.errors.courseId}</p>}
              </div>
              <div className="admin-field">
                <label htmlFor="class-teacher">Giáo viên phụ trách</label>
                <SearchableSelect

                  value={form.teacherId}
                  invalid={Boolean(formFieldErrors.errors.teacherId)} {...formFieldErrors.fieldProps("teacherId", "class-teacher")}
                  onChange={(v) => {
                    setForm((f) => ({ ...f, teacherId: v }));
                    formFieldErrors.clearError("teacherId");
                  }}
                  options={teachers.map((t) => ({ value: String(t.id), label: `${t.fullName} (${t.username})` }))}
                  placeholder="-- Chọn giáo viên --"
                />

                {formFieldErrors.errors.teacherId && <p id={formFieldErrors.errorId("teacherId")} className="field-error">{formFieldErrors.errors.teacherId}</p>}
              </div>

              {form.status !== "CLOSED" && (
                <div className="admin-field">
                  <label htmlFor="class-status">Trạng thái lớp</label>
                  <select id="class-status" value={form.status} onChange={(event) => {
                    setForm((current) => ({ ...current, status: event.target.value as ClassStatus }));
                    formFieldErrors.clearError("openingDate");
                  }}>
                    <option value="ACTIVE">Đang hoạt động</option>
                    <option value="UPCOMING">Chuẩn bị khai giảng</option>
                  </select>
                </div>
              )}
              {form.status === "UPCOMING" && (
                <div className="admin-field">
                  <label htmlFor="class-opening-date">Ngày khai giảng</label>
                  <DatePicker value={form.openingDate} required
                    {...formFieldErrors.fieldProps("openingDate", "class-opening-date")}
                    onChange={(openingDate) => {
                      setForm((current) => ({ ...current, openingDate }));
                      formFieldErrors.clearError("openingDate");
                    }} />
                  {formFieldErrors.errors.openingDate && (
                    <p className="field-error" id={formFieldErrors.errorId("openingDate")}>{formFieldErrors.errors.openingDate}</p>
                  )}
                </div>
              )}

              <div className="admin-field">
                <label htmlFor="class-tuition">Học phí (VNĐ)</label>
                <input

                  type="text"
                  inputMode="numeric"
                  value={formatThousands(form.tuitionFee)}
                  {...formFieldErrors.fieldProps("tuitionFee", "class-tuition")}
                  onChange={(e) => {
                    setForm((f) => ({ ...f, tuitionFee: digitsOnly(e.target.value) }));
                    formFieldErrors.clearError("tuitionFee");
                  }}
                  required />

                {formFieldErrors.errors.tuitionFee && <p id={formFieldErrors.errorId("tuitionFee")} className="field-error">{formFieldErrors.errors.tuitionFee}</p>}
              </div>

              <div className="admin-field">
                <label htmlFor="class-max-students">Sĩ số tối đa</label>
                <input

                  type="number"
                  min={1}
                  value={form.maxStudents}
                  {...formFieldErrors.fieldProps("maxStudents", "class-max-students")}
                  onChange={(e) => {
                    setForm((f) => ({ ...f, maxStudents: e.target.value }));
                    formFieldErrors.clearError("maxStudents");
                  }}
                  required />

                {formFieldErrors.errors.maxStudents && <p id={formFieldErrors.errorId("maxStudents")} className="field-error">{formFieldErrors.errors.maxStudents}</p>}
              </div>
            </div>

            <div className="class-editor-options">
              <p aria-live="polite">
                Số buổi học: <strong>{form.courseId
                  ? courseById.get(Number(form.courseId))?.totalSessions ?? "Chưa cập nhật"
                  : "Chưa chọn khoá học"}</strong>
              </p>
              <div className="admin-field">
                <label className="admin-checkbox-label">
                  <AnimatedToggle type="checkbox" checked={form.visibleOnHomepage}
                    onChange={(event) => setForm((current) => ({ ...current, visibleOnHomepage: event.target.checked }))} />
                  Hiển thị công khai trong khóa học
                </label>
              </div>
              <div className="admin-field">
                <label className="admin-checkbox-label" htmlFor="class-has-certificate">
                  <AnimatedToggle
                    id="class-has-certificate"
                    type="checkbox"
                    checked={form.hasCertificate}
                    onChange={(e) => setForm((f) => ({ ...f, hasCertificate: e.target.checked }))}
                  />
                  Cấp chứng chỉ khi hoàn thành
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
        <h2>Gán học viên vào lớp</h2>
        <form className="admin-form" onSubmit={handleAssign} noValidate>
          <FormErrors {...assignFieldErrors} />
          <div className="admin-form-grid">
            <div className="admin-field">
              <label htmlFor="assign-class">Lớp học</label>
              <SearchableSelect

                value={assignForm.classId}
                invalid={Boolean(assignFieldErrors.errors.classId)} {...assignFieldErrors.fieldProps("classId", "assign-class")}
                onChange={(v) => {
                  setAssignForm({ classId: v, studentUserId: "" });
                  setRemoveSelection(new Set());
                  assignFieldErrors.clearAll();
                }}
                options={classes.map((c) => ({ value: String(c.id), label: c.name }))}
                placeholder="-- Chọn lớp --"
              />

              {assignFieldErrors.errors.classId && <p id={assignFieldErrors.errorId("classId")} className="field-error">{assignFieldErrors.errors.classId}</p>}
            </div>

            <div className="admin-field">
              <label htmlFor="assign-student">Học viên</label>
              <SearchableSelect

                value={assignForm.studentUserId}
                invalid={Boolean(assignFieldErrors.errors.studentUserId)} {...assignFieldErrors.fieldProps("studentUserId", "assign-student")}
                onChange={(v) => {
                  setAssignForm((f) => ({ ...f, studentUserId: v }));
                  assignFieldErrors.clearError("studentUserId");
                }}
                options={assignableStudents.map((s) => ({ value: String(s.id), label: `${s.fullName} (${s.username})` }))}
                placeholder="-- Chọn học viên --"
              />

              {assignFieldErrors.errors.studentUserId && <p id={assignFieldErrors.errorId("studentUserId")} className="field-error">{assignFieldErrors.errors.studentUserId}</p>}
            </div>
          </div>

          <div className="admin-form-actions">
            <button className="admin-btn admin-btn--primary" type="submit" disabled={isAssigning !== null}>
              {isAssigning === "enroll" ? "Đang gán..." : "Gán vào lớp"}
            </button>
          </div>
        </form>

        {selectedAssignClass && (
          <div className="admin-field">
            <label>Học viên hiện tại của lớp ({selectedAssignClass.students?.length ?? 0})</label>
            {!selectedAssignClass.students || selectedAssignClass.students.length === 0 ? (
              <p className="admin-hint">Lớp này chưa có học viên nào.</p>
            ) : (
              <>
                <div className="admin-table-wrap">
                  <DataTable className="admin-table admin-table--selectable" caption={<>Gán học viên vào lớp</>}>
                    <thead>
                      <tr>
                        <th scope="col">Họ và tên</th>
                        <th scope="col">Username</th>
                        <th scope="col">Số điện thoại</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedAssignClass.students.map((s) => (
                        <tr
                          key={s.id}
                          className={removeSelection.has(s.id) ? "admin-table-row--selected" : undefined}
                          onClick={() => toggleRemoveSelection(s.id)}
                        >
                          <td className="admin-table-cell--key">{s.fullName}</td>
                          <td className="admin-table-cell--key admin-table-cell--wrap">{s.username}</td>
                          <td>{s.phone || "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </DataTable>
                </div>
                <p className="admin-hint">Chạm vào một hàng để chọn/bỏ chọn học viên cần gỡ.</p>
                <div className="admin-form-actions">
                  <button
                    type="button"
                    className="admin-btn admin-btn--danger"
                    disabled={isAssigning !== null || removeSelection.size === 0}
                    onClick={handleUnassignSelected}
                  >
                    {isAssigning === "drop"
                      ? "Đang gỡ..."
                      : `Gỡ khỏi lớp (${removeSelection.size})`}
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </section>

      <section className="admin-card">
        <h2>Danh sách lớp học ({classes.length})</h2>
        <div className="admin-table-wrap">
          <DataTable className="admin-table admin-table--clickable" caption={<>Danh sách lớp học ({classes.length})</>}>
            <thead>
              <tr>
                <th scope="col">Tên lớp</th>
                <th scope="col">Khoá học</th>
                <th scope="col">Giáo viên</th>
                <th scope="col">Học phí</th>
                <th scope="col">Sĩ số</th>
                <th scope="col">Trạng thái</th>
                <th scope="col">Ngày tạo</th>
                <th scope="col">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {classes.map((cls) => {
                const course = courseById.get(cls.courseId);
                return (
                  <tr key={cls.id} onClick={() => navigate(`/admin/classes/${cls.id}`)}>
                    <td className="admin-table-cell--key admin-table-cell--wrap">{cls.name}</td>
                    <td className="admin-table-cell--key admin-table-cell--wrap">{course?.name ?? "—"}</td>
                    <td className="admin-table-cell--key admin-table-cell--wrap">{cls.teacherName ?? "—"}</td>
                    <td className="num">{formatCurrency(cls.tuitionFee)}</td>
                    <td className="num">
                      {cls.currentStudents}/{cls.maxStudents}
                    </td>
                    <td>
                      <span
                        className={`status-badge ${cls.status === "ACTIVE" ? "status-badge--success" : cls.status === "CLOSED" ? "status-badge--danger" : ""}`}
                      >
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                          <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" />
                        </svg>
                        {cls.status === "ACTIVE" ? "Đang hoạt động" : cls.status === "UPCOMING" ? "Chuẩn bị khai giảng" : "Đã đóng"}
                      </span>
                    </td>
                    <td>{formatDateTime(cls.createdAt)}</td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <div className="admin-actions">
                        <Link to={`/admin/classes/${cls.id}`} className="admin-btn admin-btn--neutral">
                          Xem lịch
                        </Link>
                        {cls.status !== "CLOSED" && (
                          <>
                            <button
                              type="button"
                              className="admin-btn admin-btn--neutral"
                              onClick={() => openEditForm(cls)}
                            >
                              Sửa
                            </button>
                            <button
                              type="button"
                              className="admin-btn admin-btn--danger"
                              disabled={pendingActionId === cls.id}
                              onClick={() => handleClose(cls.id)}
                            >
                              Đóng lớp
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </DataTable>
        </div>
      </section>
    </div>
  );
}
