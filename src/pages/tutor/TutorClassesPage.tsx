import { DataTable } from "../../components/common/DataTable";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { LoadingIndicator } from "../../components/common/LoadingIndicator";
import { classService } from "../../services/classService";
import { courseService } from "../../services/courseService";
import { scheduleService } from "../../services/scheduleService";
import type { ClassEntity, Schedule } from "../../types/class.types";
import type { Course } from "../../types/course.types";
import { formatCurrency, formatDate, formatTime } from "../../utils/format";

export function TutorClassesPage() {
  const navigate = useNavigate();
  const [classes, setClasses] = useState<ClassEntity[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [upcoming, setUpcoming] = useState<Schedule[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const courseById = new Map(courses.map((c) => [c.id, c]));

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
        <h2>Lớp đang dạy ({classes.length})</h2>
        {classes.length === 0 ? (
          <p className="admin-hint">Bạn chưa được phân công lớp học nào.</p>
        ) : (
          <div className="admin-table-wrap">
            <DataTable className="admin-table admin-table--clickable admin-table--aligned" caption={<>Lớp đang dạy ({classes.length})</>}>
              <colgroup>
                <col style={{ width: "20%" }} />
                <col style={{ width: "20%" }} />
                <col style={{ width: "12%" }} />
                <col style={{ width: "12%" }} />
                <col style={{ width: "14%" }} />
                <col style={{ width: "22%" }} />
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
                {classes.map((cls) => {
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
                        <span
                          className={`status-badge ${cls.status === "ACTIVE" ? "status-badge--success" : "status-badge--danger"}`}
                        >
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                            <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" />
                          </svg>
                          {cls.status === "ACTIVE" ? "Đang mở" : "Đã đóng"}
                        </span>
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
      </section>

      <section className="admin-card">
        <h2>Lịch dạy sắp tới ({upcoming.length})</h2>
        {upcoming.length === 0 ? (
          <p className="admin-hint">Không có buổi dạy nào sắp tới.</p>
        ) : (
          <div className="admin-table-wrap">
            <DataTable className="admin-table admin-table--clickable admin-table--aligned" caption={<>Lịch dạy sắp tới ({upcoming.length})</>}>
              <colgroup>
                <col style={{ width: "20%" }} />
                <col style={{ width: "20%" }} />
                <col style={{ width: "12%" }} />
                <col style={{ width: "12%" }} />
                <col style={{ width: "14%" }} />
                <col style={{ width: "22%" }} />
              </colgroup>
              <thead>
                <tr>
                  <th scope="col">Tên lớp</th>
                  <th scope="col">Ngày học</th>
                  <th colSpan={4} scope="col">Giờ học</th>
                </tr>
              </thead>
              <tbody>
                {upcoming.map((s) => (
                  <tr key={s.id} onClick={() => navigate(`/tutor/classes/${s.classId}`)}>
                    <td className="admin-table-cell--key">{s.className ?? `Lớp #${s.classId}`}</td>
                    <td className="admin-table-cell--key">{formatDate(s.sessionDate)}</td>
                    <td colSpan={4} className="num">
                      {formatTime(s.startTime)} - {formatTime(s.endTime)}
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
