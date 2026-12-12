import { DataTable } from "../../components/common/DataTable";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { LoadingIndicator } from "../../components/common/LoadingIndicator";
import { DocumentList } from "../../components/common/DocumentList";
import { Modal } from "../../components/common/Modal";
import { classService } from "../../services/classService";
import { courseService } from "../../services/courseService";
import { scheduleService } from "../../services/scheduleService";
import type { ClassEntity, Schedule } from "../../types/class.types";
import type { Course } from "../../types/course.types";
import { formatCurrency, formatDate, formatTime } from "../../utils/format";

export function StudentClassesPage() {
  const [myClasses, setMyClasses] = useState<ClassEntity[]>([]);
  const [openClasses, setOpenClasses] = useState<ClassEntity[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [upcoming, setUpcoming] = useState<Schedule[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [docsScheduleId, setDocsScheduleId] = useState<number | null>(null);

  const courseById = new Map(courses.map((c) => [c.id, c]));

  const loadData = useCallback(async () => {
    try {
      const [mine, all, courseList, schedules] = await Promise.all([
        classService.getMyClasses(),
        classService.getClasses(),
        courseService.getCourses(),
        scheduleService.getUpcoming(),
      ]);
      const myIds = new Set(mine.map((c) => c.id));
      setMyClasses(mine);
      setOpenClasses(all.filter((c) => c.status === "ACTIVE" && !myIds.has(c.id)));
      setCourses(courseList);
      setUpcoming(schedules);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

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
        <h2>Lớp đã đăng ký ({myClasses.length})</h2>
        {myClasses.length === 0 ? (
          <p className="admin-hint">Bạn chưa đăng ký lớp học nào.</p>
        ) : (
          <div className="admin-table-wrap">
            <DataTable className="admin-table admin-table--aligned" caption={<>Lớp đã đăng ký ({myClasses.length})</>}>
              <colgroup>
                <col style={{ width: "16%" }} />
                <col style={{ width: "20%" }} />
                <col style={{ width: "14%" }} />
                <col style={{ width: "14%" }} />
                <col style={{ width: "14%" }} />
                <col style={{ width: "22%" }} />
              </colgroup>
              <thead>
                <tr>
                  <th scope="col">Tên lớp</th>
                  <th scope="col">Khoá học</th>
                  <th scope="col">Giáo viên</th>
                  <th scope="col">Học phí</th>
                  <th scope="col">Trạng thái</th>
                  <th scope="col">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {myClasses.map((cls) => {
                  const course = courseById.get(cls.courseId);
                  return (
                    <tr key={cls.id}>
                      <td className="admin-table-cell--key">{cls.name}</td>
                      <td className="admin-table-cell--key">{course?.name ?? "—"}</td>
                      <td className="admin-table-cell--key">{cls.teacherName ?? "—"}</td>
                      <td className="num">{formatCurrency(cls.tuitionFee)}</td>
                      <td>
                        <span
                          className={`status-badge ${cls.status === "ACTIVE" ? "status-badge--success" : "status-badge--danger"}`}
                        >
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                            <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" />
                          </svg>
                          {cls.status === "ACTIVE" ? "Đang mở" : "Đã đóng"}
                        </span>
                      </td>
                      <td>
                        {cls.status === "ACTIVE" && (
                          <div className="admin-actions">
                            <Link to={`/student/classes/${cls.id}/quizzes`} className="admin-btn admin-btn--neutral">
                              Quiz
                            </Link>
                            <Link
                              to={`/student/classes/${cls.id}/materials`}
                              className="admin-btn admin-btn--neutral"
                            >
                              Học liệu
                            </Link>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </DataTable>
          </div>
        )}
      </section>

      <section className="admin-card">
        <h2>Lớp đang mở đăng ký ({openClasses.length})</h2>
        {openClasses.length === 0 ? (
          <p className="admin-hint">Hiện không có lớp nào đang mở đăng ký.</p>
        ) : (
          <div className="admin-table-wrap">
            <DataTable className="admin-table admin-table--aligned" caption={<>Lớp đang mở đăng ký ({openClasses.length})</>}>
              <colgroup>
                <col style={{ width: "16%" }} />
                <col style={{ width: "20%" }} />
                <col style={{ width: "14%" }} />
                <col style={{ width: "14%" }} />
                <col style={{ width: "14%" }} />
                <col style={{ width: "22%" }} />
              </colgroup>
              <thead>
                <tr>
                  <th scope="col">Tên lớp</th>
                  <th scope="col">Khoá học</th>
                  <th scope="col">Giáo viên</th>
                  <th scope="col">Học phí</th>
                  <th colSpan={2} scope="col">Sĩ số</th>
                </tr>
              </thead>
              <tbody>
                {openClasses.map((cls) => {
                  const course = courseById.get(cls.courseId);
                  return (
                    <tr key={cls.id}>
                      <td className="admin-table-cell--key">{cls.name}</td>
                      <td className="admin-table-cell--key">{course?.name ?? "—"}</td>
                      <td className="admin-table-cell--key">{cls.teacherName ?? "—"}</td>
                      <td className="num">{formatCurrency(cls.tuitionFee)}</td>
                      <td colSpan={2} className="num">
                        {cls.currentStudents}/{cls.maxStudents}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </DataTable>
          </div>
        )}
      </section>

      <section className="admin-card">
        <h2 id="upcoming-schedule" tabIndex={-1}>Lịch học sắp tới ({upcoming.length})</h2>
        {upcoming.length === 0 ? (
          <p className="admin-hint">Không có buổi học nào sắp tới.</p>
        ) : (
          <div className="admin-table-wrap">
            <DataTable className="admin-table admin-table--aligned" caption={<>Lịch học sắp tới ({upcoming.length})</>}>
              <colgroup>
                <col style={{ width: "16%" }} />
                <col style={{ width: "20%" }} />
                <col style={{ width: "14%" }} />
                <col style={{ width: "14%" }} />
                <col style={{ width: "14%" }} />
                <col style={{ width: "22%" }} />
              </colgroup>
              <thead>
                <tr>
                  <th scope="col">Lớp</th>
                  <th scope="col">Ngày học</th>
                  <th colSpan={3} scope="col">Giờ học</th>
                  <th scope="col">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {upcoming.map((s) => (
                  <tr key={s.id}>
                    <td className="admin-table-cell--key">{s.className ?? `Lớp #${s.classId}`}</td>
                    <td className="admin-table-cell--key">{formatDate(s.sessionDate)}</td>
                    <td colSpan={3} className="num">
                      {formatTime(s.startTime)} - {formatTime(s.endTime)}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="admin-btn admin-btn--neutral"
                        onClick={() => setDocsScheduleId(s.id)}
                      >
                        Học liệu
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </DataTable>
          </div>
        )}
      </section>

      {docsScheduleId !== null && (
        <Modal title="Học liệu buổi học" onClose={() => setDocsScheduleId(null)}>
          <DocumentList scheduleId={docsScheduleId} canManage={false} />
        </Modal>
      )}
    </div>
  );
}
