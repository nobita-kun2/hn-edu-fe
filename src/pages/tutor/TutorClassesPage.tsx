import { ClassStatusBadge } from "../../components/common/ClassStatusBadge";
import { DataTable } from "../../components/common/DataTable";
import { DatePicker } from "../../components/common/DatePicker";
import { SearchableSelect } from "../../components/common/SearchableSelect";
import { TablePagination } from "../../components/common/TablePagination";
import { AdminListFilters } from "../admin/AdminListFilters";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { LoadingIndicator } from "../../components/common/LoadingIndicator";
import { classService } from "../../services/classService";
import { courseService } from "../../services/courseService";
import { scheduleService } from "../../services/scheduleService";
import type { ClassEntity, Schedule } from "../../types/class.types";
import type { Course } from "../../types/course.types";
import { formatCurrency, formatDate, formatTime, toIsoDate } from "../../utils/format";
import { normalizeSearch } from "../../utils/search";

const classStatuses = [
  { value: "ACTIVE", label: "Đang mở" },
  { value: "UPCOMING", label: "Chuẩn bị khai giảng" },
  { value: "CLOSED", label: "Đã đóng" },
];

function useFilteredTable<T, F extends object>(rows: T[], initial: F, matches: (row: T, filters: F) => boolean) {
  const [filters, setFilters] = useState(initial);
  const [page, setPage] = useState(0);
  const [size, setPageSize] = useState(10);
  const filtered = rows.filter((row) => matches(row, filters));
  const total = filtered.length;
  function change(values: Partial<F>) {
    setFilters((current) => ({ ...current, ...values }));
    setPage(0);
  }
  function setSize(next: number) {
    setPageSize(next);
    setPage(0);
  }
  return {
    filters, change, reset: () => change(initial), total,
    items: filtered.slice(page * size, (page + 1) * size),
    pagination: { total, totalPages: Math.ceil(total / size), page, size, setPage, setSize, loading: false },
  };
}

export function TutorClassesPage() {
  const navigate = useNavigate();
  const [classes, setClasses] = useState<ClassEntity[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [upcoming, setUpcoming] = useState<Schedule[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const courseById = new Map(courses.map((c) => [c.id, c]));
  const courseIds = new Set(classes.map((cls) => cls.courseId));
  const classPage = useFilteredTable(classes, { name: "", course: "", status: "" }, (cls, f) =>
    normalizeSearch(cls.name).includes(normalizeSearch(f.name))
    && (!f.course || String(cls.courseId) === f.course)
    && (!f.status || cls.status === f.status));

  const [dateRevision, setDateRevision] = useState(0);
  const scheduleClasses = new Map(upcoming.map((s) => [s.classId, s.className ?? `Lớp #${s.classId}`]));
  const schedulePage = useFilteredTable(upcoming, { classId: "", from: "", to: "" }, (s, f) => {
    const date = toIsoDate(formatDate(s.sessionDate));
    return (!f.classId || String(s.classId) === f.classId)
      && (!f.from || date >= f.from) && (!f.to || date <= f.to);
  });
  const { from, to } = schedulePage.filters;
  const invalidRange = Boolean(from && to && from > to);

  useEffect(() => {
    Promise.all([classService.getMyClasses(), courseService.getCourses(), scheduleService.getUpcoming()])
      .then(([classList, courseList, schedules]) => {
        setClasses(classList);
        setCourses(courseList);
        setUpcoming(schedules);
      })
      .finally(() => setIsLoading(false));
  }, []);

  if (isLoading) {
    return (
      <div className="admin-page">
        <h1>Lớp học của tôi</h1>
        <LoadingIndicator />
      </div>
    );
  }

  return (
    <div className="admin-page">
      <h1>Lớp học của tôi</h1>

      <section className="admin-card">
        <h2>Lớp đang dạy ({classPage.total})</h2>
        <AdminListFilters label="Tên lớp" query={classPage.filters.name} count={classPage.total}
          onQueryChange={(name) => classPage.change({ name })} onReset={classPage.reset}>
          <div className="admin-field">
            <label htmlFor="tutor-course">Khoá học</label>
            <SearchableSelect id="tutor-course" value={classPage.filters.course} ignoreAccents
              placeholder="Tất cả khoá học" onChange={(course) => classPage.change({ course })}
              options={courses.filter((c) => courseIds.has(c.id)).map((c) => ({ value: String(c.id), label: c.name }))} />
          </div>
          <div className="admin-field">
            <label htmlFor="tutor-status">Trạng thái</label>
            <SearchableSelect id="tutor-status" value={classPage.filters.status} ignoreAccents
              placeholder="Tất cả trạng thái" options={classStatuses}
              onChange={(status) => classPage.change({ status })} />
          </div>
        </AdminListFilters>
        {classes.length === 0 ? (
          <p className="admin-hint">Bạn chưa được phân công lớp học nào.</p>
        ) : !classPage.total ? (
          <p className="admin-hint">Không tìm thấy lớp phù hợp.</p>
        ) : (
          <div className="admin-table-wrap">
            <DataTable className="admin-table admin-table--clickable" caption="Lớp đang dạy">
              <colgroup>
                <col style={{ width: "20%" }} />
                <col style={{ width: "20%" }} />
                <col style={{ width: "12%" }} />
                <col style={{ width: "12%" }} />
                <col style={{ width: "22%" }} />
                <col style={{ width: "14%" }} />
              </colgroup>
              <thead>
                <tr>
                  <th scope="col">Tên lớp</th>
                  <th scope="col">Khoá học</th>
                  <th scope="col">Học phí</th>
                  <th scope="col">Sĩ số</th>
                  <th scope="col">Trạng thái</th>
                  <th scope="col">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {classPage.items.map((cls) => {
                  const course = courseById.get(cls.courseId);
                  return (
                    <tr key={cls.id} onClick={() => navigate(`/tutor/classes/${cls.id}`)}>
                      <td className="admin-table-cell--key">{cls.name}</td>
                      <td className="admin-table-cell--key">{course?.name ?? "—"}</td>
                      <td className="num">{formatCurrency(cls.tuitionFee)}</td>
                      <td className="num">
                        {cls.currentStudents}/{cls.maxStudents}
                      </td>
                      <td>
                        <ClassStatusBadge {...cls} />
                      </td>
                      <td onClick={(e) => e.stopPropagation()}>
                        <Link to={`/tutor/classes/${cls.id}`} className="admin-btn admin-btn--neutral">
                          Xem lịch
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </DataTable>
          </div>
        )}
        {classPage.total > 0 && <TablePagination label="Phân trang lớp đang dạy" {...classPage.pagination} />}
      </section>

      <section className="admin-card">
        <h2>Lịch dạy sắp tới ({schedulePage.total})</h2>
        <div className="admin-form admin-list-filters" role="search" aria-label="Lọc lịch dạy">
          <div className="admin-form-grid">
            <div className="admin-field">
              <label htmlFor="tutor-schedule-class">Lớp học</label>
              <SearchableSelect id="tutor-schedule-class" value={schedulePage.filters.classId} ignoreAccents
                placeholder="Tất cả lớp học" onChange={(classId) => schedulePage.change({ classId })}
                options={Array.from(scheduleClasses, ([id, label]) => ({ value: String(id), label }))} />
            </div>
            <div className="admin-field">
              <label htmlFor="tutor-from">Ngày học từ</label>
              <DatePicker key={dateRevision} id="tutor-from" value={from}
                onChange={(from) => schedulePage.change({ from })} />
            </div>
            <div className="admin-field">
              <label htmlFor="tutor-to">Ngày học đến</label>
              <DatePicker key={dateRevision} id="tutor-to" value={to} invalid={invalidRange}
                aria-describedby={invalidRange ? "tutor-range-error" : undefined}
                onChange={(to) => schedulePage.change({ to })} />
              {invalidRange && <p id="tutor-range-error" className="field-error" role="alert">Ngày kết thúc phải từ ngày bắt đầu trở đi.</p>}
            </div>
          </div>
          <div className="admin-form-actions">
            <button className="admin-btn admin-btn--neutral" type="button" onClick={() => {
              schedulePage.reset();
              setDateRevision((revision) => revision + 1);
            }}>Xoá bộ lọc</button>
            <p className="admin-hint" role="status">{schedulePage.total} kết quả</p>
          </div>
        </div>
        {upcoming.length === 0 ? (
          <p className="admin-hint">Không có buổi dạy nào sắp tới.</p>
        ) : invalidRange ? null : !schedulePage.total ? (
          <p className="admin-hint">Không tìm thấy buổi dạy phù hợp.</p>
        ) : (
          <div className="admin-table-wrap">
            <DataTable className="admin-table admin-table--clickable" caption="Lịch dạy sắp tới">
              <colgroup>
                <col style={{ width: "44%" }} />
                <col style={{ width: "28%" }} />
                <col style={{ width: "28%" }} />
              </colgroup>
              <thead>
                <tr>
                  <th scope="col">Tên lớp</th>
                  <th scope="col">Ngày học</th>
                  <th scope="col">Giờ học</th>
                </tr>
              </thead>
              <tbody>
                {schedulePage.items.map((s) => (
                  <tr key={s.id} onClick={() => navigate(`/tutor/classes/${s.classId}`)}>
                    <td className="admin-table-cell--key">{s.className ?? `Lớp #${s.classId}`}</td>
                    <td className="admin-table-cell--key">{formatDate(s.sessionDate)}</td>
                    <td className="num">
                      {formatTime(s.startTime)} - {formatTime(s.endTime)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </DataTable>
          </div>
        )}
        {schedulePage.total > 0 && <TablePagination label="Phân trang lịch dạy sắp tới" {...schedulePage.pagination} />}
      </section>
    </div>
  );
}
