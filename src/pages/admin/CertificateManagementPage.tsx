import { CertificateFonts } from "../../components/common/CertificateFonts";
import { DataTable } from "../../components/common/DataTable";
import { FormErrors } from "../../components/common/FormErrors";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { isAxiosError } from "axios";
import { LoadingIndicator } from "../../components/common/LoadingIndicator";
import { SearchableSelect } from "../../components/common/SearchableSelect";
import { useToast } from "../../hooks/useToast";
import { useConfirm } from "../../hooks/useConfirm";
import { useFieldErrors } from "../../hooks/useFieldErrors";
import { classService } from "../../services/classService";
import { courseService } from "../../services/courseService";
import { programService } from "../../services/programService";
import { certificateService } from "../../services/certificateService";
import type { ClassEntity } from "../../types/class.types";
import type { Course } from "../../types/course.types";
import type { Program } from "../../types/program.types";
import type { CertificateFilterParams, CertificateResponse } from "../../types/certificate.types";
import { formatDateTime } from "../../utils/format";

const emptyFilters = {
  programId: "",
  courseId: "",
  classId: "",
};

const emptyForm = {
  classId: "",
  studentUserId: "",
};

function getErrorMessage(err: unknown, fallback: string): string {
  return isAxiosError(err)
    ? ((err.response?.data as { message?: string; } | undefined)?.message ?? fallback)
    : fallback;
}

export function CertificateManagementPage() {
  const { showToast } = useToast();
  const confirm = useConfirm();

  const [classes, setClasses] = useState<ClassEntity[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [programs, setPrograms] = useState<Program[]>([]);
  const [certificates, setCertificates] = useState<CertificateResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [filters, setFilters] = useState(emptyFilters);
  const [isSearching, setIsSearching] = useState(false);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const formFieldErrors = useFieldErrors();
  const [pendingActionId, setPendingActionId] = useState<number | null>(null);

  function buildFilterParams(f: typeof filters): CertificateFilterParams {
    return {
      classId: f.classId ? Number(f.classId) : undefined,
    };
  }

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [classList, courseList, programList, certificateList] = await Promise.all([
        classService.getClasses(),
        courseService.getCourses(),
        programService.getPrograms(),
        certificateService.getCertificates(buildFilterParams(filters)),
      ]);
      setClasses(classList);
      setCourses(courseList);
      setPrograms(programList);
      setCertificates(certificateList);
    } catch (err) {
      setLoadError(getErrorMessage(err, "Không tải được dữ liệu chứng chỉ. Vui lòng thử lại."));
    } finally {
      setIsLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleSearch(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setIsSearching(true);
    try {
      setCertificates(await certificateService.getCertificates(buildFilterParams(filters)));
    } finally {
      setIsSearching(false);
    }
  }

  async function handleResetFilters() {
    setFilters(emptyFilters);
    setIsSearching(true);
    try {
      setCertificates(await certificateService.getCertificates());
    } finally {
      setIsSearching(false);
    }
  }

  function openCreateForm() {
    setForm(emptyForm);
    formFieldErrors.clearAll();
    setIsFormOpen(true);
  }

  const coursesForFilterProgram = filters.programId
    ? courses.filter((c) => String(c.programId) === filters.programId)
    : courses;
  const classesForFilterCourse = filters.courseId
    ? classes.filter((c) => String(c.courseId) === filters.courseId)
    : filters.programId
      ? classes.filter((c) => coursesForFilterProgram.some((co) => co.id === c.courseId))
      : classes;

  const certifiableClasses = classes.filter((c) => c.hasCertificate);
  const selectedFormClass = classes.find((c) => String(c.id) === form.classId);
  const alreadyIssuedStudentIds = new Set(
    certificates.filter((c) => String(c.classId) === form.classId).map((c) => c.studentUserId),
  );
  const issuableStudents = (selectedFormClass?.students ?? []).filter((s) => !alreadyIssuedStudentIds.has(s.id));

  async function handleFormSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    formFieldErrors.clearAll();

    const classId = Number(form.classId);
    const studentUserId = Number(form.studentUserId);
    let hasError = false;
    if (!classId) {
      formFieldErrors.setError("classId", "Vui lòng chọn lớp.");
      hasError = true;
    }
    if (!studentUserId) {
      formFieldErrors.setError("studentUserId", "Vui lòng chọn học viên.");
      hasError = true;
    }
    if (hasError) return;

    setIsSubmitting(true);
    try {
      await certificateService.issueCertificate(classId, studentUserId);
      setIsFormOpen(false);
      await loadData();
      showToast("Đã cấp chứng chỉ cho học viên.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleRevoke(id: number) {
    const ok = await confirm({
      message: "Thu hồi chứng chỉ này? Có thể cấp lại sau.",
      confirmText: "Thu hồi",
      requireHold: true,
      danger: true,
    });
    if (!ok) return;
    setPendingActionId(id);
    try {
      await certificateService.revokeCertificate(id);
      await loadData();
      showToast("Đã thu hồi chứng chỉ.");
    } finally {
      setPendingActionId(null);
    }
  }

  if (isLoading) {
    return (
      <div className="admin-page"><CertificateFonts />
        <h1>Chứng chỉ</h1>
        <LoadingIndicator />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="admin-page"><CertificateFonts />
        <h1>Chứng chỉ</h1>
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
    <div className="admin-page"><CertificateFonts />
      <div className="admin-page-header">
        <h1>Chứng chỉ</h1>
        <button type="button" className="admin-btn admin-btn--primary" onClick={openCreateForm}>
          + Cấp chứng chỉ
        </button>
      </div>

      <section className="admin-card">
        <h2>Lọc</h2>
        <form className="admin-form" onSubmit={handleSearch}>
          <div className="admin-form-grid">
            <div className="admin-field">
              <label htmlFor="filter-program">Chương trình đào tạo</label>
              <SearchableSelect
                id="filter-program"
                value={filters.programId}
                onChange={(v) => setFilters({ programId: v, courseId: "", classId: "" })}
                options={programs.map((p) => ({ value: String(p.id), label: p.name }))}
                placeholder="-- Tất cả chương trình --"
              />
            </div>

            <div className="admin-field">
              <label htmlFor="filter-course">Khoá học</label>
              <SearchableSelect
                id="filter-course"
                value={filters.courseId}
                onChange={(v) => setFilters((f) => ({ ...f, courseId: v, classId: "" }))}
                options={coursesForFilterProgram.map((c) => ({ value: String(c.id), label: c.name }))}
                placeholder="-- Tất cả khoá học --"
              />
            </div>

            <div className="admin-field">
              <label htmlFor="filter-class">Lớp học</label>
              <SearchableSelect
                id="filter-class"
                value={filters.classId}
                onChange={(v) => setFilters((f) => ({ ...f, classId: v }))}
                options={classesForFilterCourse.map((c) => ({ value: String(c.id), label: c.name }))}
                placeholder="-- Tất cả lớp học --"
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
          <h2>Cấp chứng chỉ mới</h2>
          <form className="admin-form" onSubmit={handleFormSubmit} noValidate>
            <FormErrors {...formFieldErrors} />
            <div className="admin-form-grid">
              <div className="admin-field">
                <label htmlFor="cert-class">Lớp học</label>
                <SearchableSelect

                  value={form.classId}
                  invalid={Boolean(formFieldErrors.errors.classId)} {...formFieldErrors.fieldProps("classId", "cert-class")}
                  onChange={(v) => {
                    setForm({ classId: v, studentUserId: "" });
                    formFieldErrors.clearAll();
                  }}
                  options={certifiableClasses.map((c) => ({ value: String(c.id), label: c.name }))}
                  placeholder="-- Chọn lớp --"
                />
                {certifiableClasses.length === 0 && (
                  <p className="admin-hint">Chưa có lớp nào được bật cấp chứng chỉ.</p>
                )}

                {formFieldErrors.errors.classId && <p id={formFieldErrors.errorId("classId")} className="field-error">{formFieldErrors.errors.classId}</p>}
              </div>

              <div className="admin-field">
                <label htmlFor="cert-student">Học viên</label>
                <SearchableSelect

                  value={form.studentUserId}
                  disabled={!form.classId}
                  invalid={Boolean(formFieldErrors.errors.studentUserId)} {...formFieldErrors.fieldProps("studentUserId", "cert-student")}
                  onChange={(v) => {
                    setForm((f) => ({ ...f, studentUserId: v }));
                    formFieldErrors.clearError("studentUserId");
                  }}
                  options={issuableStudents.map((s) => ({ value: String(s.id), label: `${s.fullName} (${s.username})` }))}
                  placeholder="-- Chọn học viên --"
                />
                {selectedFormClass && issuableStudents.length === 0 && (
                  <p className="admin-hint">Mọi học viên trong lớp đã có chứng chỉ.</p>
                )}

                {formFieldErrors.errors.studentUserId && <p id={formFieldErrors.errorId("studentUserId")} className="field-error">{formFieldErrors.errors.studentUserId}</p>}
              </div>
            </div>

            <div className="admin-form-actions">
              <button className="admin-btn admin-btn--primary" type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Đang cấp..." : "Cấp chứng chỉ"}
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
        <h2>Danh sách chứng chỉ ({certificates.length})</h2>
        {certificates.length === 0 ? (
          <p className="admin-hint">Chưa có chứng chỉ nào được cấp.</p>
        ) : (
          <div className="admin-table-wrap">
            <DataTable className="admin-table" caption={<>Danh sách chứng chỉ ({certificates.length})</>}>
              <thead>
                <tr>
                  <th scope="col">Số chứng chỉ</th>
                  <th scope="col">Học viên</th>
                  <th scope="col">Lớp</th>
                  <th scope="col">Khoá học</th>
                  <th scope="col">Ngày cấp</th>
                  <th scope="col">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {certificates.map((c) => (
                  <tr key={c.id}>
                    <td className="admin-table-cell--key">{c.certificateNumber}</td>
                    <td className="admin-table-cell--key">{c.studentName}</td>
                    <td className="admin-table-cell--key">{c.className}</td>
                    <td className="admin-table-cell--key">{c.courseName}</td>
                    <td>{formatDateTime(c.issuedAt)}</td>
                    <td>
                      <div className="admin-actions">
                        <button
                          type="button"
                          className="admin-btn admin-btn--danger"
                          disabled={pendingActionId === c.id}
                          onClick={() => handleRevoke(c.id)}
                        >
                          Thu hồi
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
    </div>
  );
}
