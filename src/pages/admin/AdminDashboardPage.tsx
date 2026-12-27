import { DataTable } from "../../components/common/DataTable";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { isAxiosError } from "axios";
import {
  Bar,
  BarChart,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { classService } from "../../services/classService";
import { scheduleService, type RescheduleRequest } from "../../services/scheduleService";
import { adminUserService } from "../../services/adminUserService";
import { registrationRequestService } from "../../services/registrationRequestService";
import { programService } from "../../services/programService";
import { courseService } from "../../services/courseService";
import { LoadingIndicator } from "../../components/common/LoadingIndicator";
import type { ClassEntity, Schedule, ScheduleStatus } from "../../types/class.types";
import type { AdminUserResponse } from "../../types/user.types";
import { compareSchedules, formatDate, formatTime } from "../../utils/format";

const SCHEDULE_STATUS_LABEL: Record<ScheduleStatus, string> = {
  PENDING_APPROVAL: "Chờ duyệt",
  SCHEDULED: "Đã lên lịch",
  COMPLETED: "Đã hoàn thành",
  CANCELLED: "Đã huỷ",
  REJECTED: "Bị từ chối",
};

const SCHEDULE_STATUS_BADGE_CLASS: Record<ScheduleStatus, string> = {
  PENDING_APPROVAL: "status-badge--warning",
  SCHEDULED: "status-badge--info",
  COMPLETED: "status-badge--success",
  CANCELLED: "status-badge--danger",
  REJECTED: "status-badge--danger",
};

interface UserStatusCounts {
  ACTIVE: number;
  PENDING: number;
  LOCKED: number;
  REJECTED: number;
}

function countByStatus(users: AdminUserResponse[]): UserStatusCounts {
  const counts: UserStatusCounts = { ACTIVE: 0, PENDING: 0, LOCKED: 0, REJECTED: 0 };
  for (const u of users) {
    if (u.status in counts) counts[u.status as keyof UserStatusCounts] += 1;
  }
  return counts;
}

function getErrorMessage(err: unknown, fallback: string): string {
  return isAxiosError(err)
    ? ((err.response?.data as { message?: string; } | undefined)?.message ?? fallback)
    : fallback;
}

interface DashboardData {
  classes: ClassEntity[];
  pendingReschedules: RescheduleRequest[];
  upcomingSchedules: Schedule[];
  teachers: AdminUserResponse[];
  students: AdminUserResponse[];
  pendingTeacherRegsCount: number;
  pendingStudentRegsCount: number;
  programCount: number;
  courseCount: number;
}

async function loadDashboardData(): Promise<DashboardData> {
  const [
    classes,
    pendingReschedules,
    upcomingSchedules,
    teachers,
    students,
    pendingTeacherRegs,
    pendingStudentRegs,
    programs,
    courses,
  ] = await Promise.all([
    classService.getClasses(),
    scheduleService.getRescheduleRequests(),
    scheduleService.getUpcoming(),
    adminUserService.getUsers("TEACHER"),
    adminUserService.getUsers("STUDENT"),
    registrationRequestService.getPending("TEACHER"),
    registrationRequestService.getPending("STUDENT"),
    programService.getPrograms(),
    courseService.getCourses(),
  ]);

  return {
    classes,
    pendingReschedules,
    upcomingSchedules,
    teachers,
    students,
    pendingTeacherRegsCount: pendingTeacherRegs.length,
    pendingStudentRegsCount: pendingStudentRegs.length,
    programCount: programs.length,
    courseCount: courses.length,
  };
}

function StatTile({
  to,
  label,
  value,
  sub,
  tone,
}: {
  to: string;
  label: string;
  value: ReactNode;
  sub?: string;
  tone?: "warning";
}) {
  return (
    <Link to={to} className={`stat-tile${tone ? ` stat-tile--${tone}` : ""}`}>
      <span className="stat-tile-label">{label}</span>
      <span className="stat-tile-value">{value}</span>
      {sub && <span className="stat-tile-sub">{sub}</span>}
    </Link>
  );
}

export function AdminDashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      setData(await loadDashboardData());
    } catch (err) {
      setLoadError(getErrorMessage(err, "Không tải được dữ liệu dashboard. Vui lòng thử lại."));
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
        <div className="admin-page-header">
          <h1>Dashboard</h1>
        </div>
        <LoadingIndicator shape="cards" />
      </div>
    );
  }

  if (loadError || !data) {
    return (
      <div className="admin-page">
        <div className="admin-page-header">
          <h1>Dashboard</h1>
        </div>
        <div className="admin-card">
          <p className="form-error" role="alert">
            {loadError ?? "Không tải được dữ liệu dashboard."}
          </p>
          <button type="button" className="admin-btn admin-btn--primary" onClick={loadData}>
            Thử lại
          </button>
        </div>
      </div>
    );
  }

  const activeClasses = data.classes.filter((c) => c.status === "ACTIVE");
  const totalEnrolledStudents = activeClasses.reduce((sum, c) => sum + c.currentStudents, 0);
  const activeTeachers = data.teachers.filter((t) => t.status === "ACTIVE").length;

  const classStatusBreakdown = [
    { name: "Đang hoạt động", value: activeClasses.length, color: "var(--color-success)" },
    { name: "Chuẩn bị khai giảng", value: data.classes.filter((c) => c.status === "UPCOMING").length, color: "var(--color-primary)" },
    { name: "Đã đóng", value: data.classes.filter((c) => c.status === "CLOSED").length, color: "var(--color-ink-soft)" },
  ];

  const teacherStatusCounts = countByStatus(data.teachers);
  const studentStatusCounts = countByStatus(data.students);
  const accountStatusData = [
    { name: "Giáo viên", ...teacherStatusCounts },
    { name: "Học viên", ...studentStatusCounts },
  ];

  const upcomingRows = data.upcomingSchedules.toSorted(compareSchedules)
    .slice(0, 6);

  return (
    <div className="admin-page">
      <div className="admin-page-header">
        <h1>Dashboard</h1>
      </div>

      <section className="admin-card">
        <h2>Cần xử lý</h2>
        <div className="stat-grid">
          <StatTile
            to="/admin/schedules"
            tone="warning"
            label="Đề xuất đổi lịch chờ duyệt"
            value={data.pendingReschedules.length}
          />
          <StatTile
            to="/admin/tutors"
            tone="warning"
            label="Giáo viên chờ duyệt"
            value={data.pendingTeacherRegsCount}
          />
          <StatTile
            to="/admin/students"
            tone="warning"
            label="Học viên chờ duyệt"
            value={data.pendingStudentRegsCount}
          />
        </div>
      </section>

      <section className="admin-card">
        <h2>Tổng quan</h2>
        <div className="stat-grid">
          <StatTile
            to="/admin/classes"
            label="Lớp đang hoạt động"
            value={activeClasses.length}
            sub={`/ ${data.classes.length} tổng`}
          />
          <StatTile to="/admin/classes" label="Học viên đang học" value={totalEnrolledStudents} />
          <StatTile
            to="/admin/tutors"
            label="Giáo viên đang hoạt động"
            value={activeTeachers}
            sub={`/ ${data.teachers.length} tổng`}
          />
          <StatTile to="/admin/programs" label="Chương trình đào tạo" value={data.programCount} />
          <StatTile to="/admin/courses" label="Khoá học" value={data.courseCount} />
        </div>
      </section>

      <div className="dashboard-split">
        <section className="admin-card">
          <h2>Lịch dạy sắp tới</h2>
          {upcomingRows.length === 0 ? (
            <p className="admin-hint">Chưa có lịch dạy sắp tới.</p>
          ) : (
            <DataTable className="admin-table" caption={<>Lịch dạy sắp tới</>}>
              <thead>
                <tr>
                  <th scope="col">Lớp</th>
                  <th scope="col">Ngày</th>
                  <th scope="col">Giờ</th>
                  <th scope="col">Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {upcomingRows.map((s) => (
                  <tr key={s.id}>
                    <td className="admin-table-cell--key">{s.className ?? "—"}</td>
                    <td className="admin-table-cell--key">{formatDate(s.sessionDate)}</td>
                    <td>
                      {formatTime(s.startTime)}–{formatTime(s.endTime)}
                    </td>
                    <td>
                      <span className={`status-badge ${SCHEDULE_STATUS_BADGE_CLASS[s.status]}`}>
                        {SCHEDULE_STATUS_LABEL[s.status]}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </DataTable>
          )}
          <Link to="/admin/schedules" className="admin-hint">
            Xem tất cả →
          </Link>
        </section>

        <section className="admin-card">
          <h2>Cần duyệt</h2>
          <ul className="dashboard-approval-list">
            <li>
              <span>Đề xuất đổi lịch chờ duyệt</span>
              <span>
                {data.pendingReschedules.length} · <Link to="/admin/schedules">Xem</Link>
              </span>
            </li>
            <li>
              <span>Đăng ký giáo viên</span>
              <span>
                {data.pendingTeacherRegsCount} · <Link to="/admin/tutors">Xem</Link>
              </span>
            </li>
            <li>
              <span>Đăng ký học viên</span>
              <span>
                {data.pendingStudentRegsCount} · <Link to="/admin/students">Xem</Link>
              </span>
            </li>
          </ul>
        </section>
      </div>

      <div className="dashboard-split">
        <section className="admin-card">
          <h2>Trạng thái lớp học</h2>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie
                data={classStatusBreakdown}
                dataKey="value"
                nameKey="name"
                innerRadius={55}
                outerRadius={80}
                paddingAngle={2}
                isAnimationActive={false}
              >
                {classStatusBreakdown.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Pie>
              <Legend />
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </section>

        <section className="admin-card">
          <h2>Trạng thái tài khoản</h2>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={accountStatusData}>
              <XAxis dataKey="name" />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Legend />
              <Bar dataKey="ACTIVE" stackId="a" fill="var(--color-success)" name="Hoạt động" isAnimationActive={false} />
              <Bar dataKey="PENDING" stackId="a" fill="var(--color-warning)" name="Chờ duyệt" isAnimationActive={false} />
              <Bar dataKey="LOCKED" stackId="a" fill="var(--color-danger)" name="Bị khoá" isAnimationActive={false} />
              <Bar dataKey="REJECTED" stackId="a" fill="var(--color-ink-soft)" name="Bị từ chối" isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </section>
      </div>
    </div>
  );
}
