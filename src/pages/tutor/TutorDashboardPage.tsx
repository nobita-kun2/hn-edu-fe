import { DataTable } from "../../components/common/DataTable";
import { mapConcurrent } from "../../utils/mapConcurrent";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { isAxiosError } from "axios";
import { Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { classService } from "../../services/classService";
import { scheduleService } from "../../services/scheduleService";
import { quizService } from "../../services/quizService";
import { LoadingIndicator } from "../../components/common/LoadingIndicator";
import type { ClassEntity, Schedule, ScheduleStatus } from "../../types/class.types";
import type { Quiz } from "../../types/quiz.types";
import { compareSchedules, formatDate, formatTime, isScheduleInProgress } from "../../utils/format";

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

function getErrorMessage(err: unknown, fallback: string): string {
  return isAxiosError(err)
    ? ((err.response?.data as { message?: string; } | undefined)?.message ?? fallback)
    : fallback;
}

interface PendingByClass {
  cls: ClassEntity;
  pendingCount: number;
}

interface DashboardData {
  classes: ClassEntity[];
  upcomingSchedules: Schedule[];
  pendingByClass: PendingByClass[];
  quizzes: Quiz[];
}

async function loadDashboardData(): Promise<DashboardData> {
  const [classes, upcomingSchedules] = await Promise.all([
    classService.getMyClasses(),
    scheduleService.getUpcoming(),
  ]);

  if (classes.length === 0) {
    return { classes, upcomingSchedules, pendingByClass: [], quizzes: [] };
  }

  const rows = await mapConcurrent(classes, async (c) => Promise.all([
    scheduleService.getMyRescheduleRequests(c.id), quizService.getQuizzesByClass(c.id),
  ]), 2);
  const reschedulesPerClass = rows.map(row => row[0]);
  const quizzesPerClass = rows.map(row => row[1]);

  const pendingByClass = classes
    .map((cls, i) => ({
      cls,
      pendingCount: reschedulesPerClass[i].length,
    }))
    .filter((p) => p.pendingCount > 0);

  return { classes, upcomingSchedules, pendingByClass, quizzes: quizzesPerClass.flat() };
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

export function TutorDashboardPage() {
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

  if (data.classes.length === 0) {
    return (
      <div className="admin-page">
        <div className="admin-page-header">
          <h1>Dashboard</h1>
        </div>
        <div className="admin-card">
          <p className="admin-hint">Bạn chưa được phân công lớp học nào.</p>
        </div>
      </div>
    );
  }

  const activeClasses = data.classes.filter((c) => c.status === "ACTIVE");
  const totalEnrolledStudents = activeClasses.reduce((sum, c) => sum + c.currentStudents, 0);
  const totalPending = data.pendingByClass.reduce((sum, p) => sum + p.pendingCount, 0);

  const classStatusBreakdown = [
    { name: "Đang dạy", value: activeClasses.length, color: "var(--color-success)" },
    { name: "Chuẩn bị khai giảng", value: data.classes.filter((c) => c.status === "UPCOMING").length, color: "var(--color-primary)" },
    { name: "Đã đóng", value: data.classes.filter((c) => c.status === "CLOSED").length, color: "var(--color-ink-soft)" },
  ];

  const quizSkillBreakdown = [
    {
      name: "Ngữ pháp",
      value: data.quizzes.filter((q) => q.skillType === "GRAMMAR").length,
      color: "var(--color-primary)",
    },
    {
      name: "Từ vựng",
      value: data.quizzes.filter((q) => q.skillType === "VOCABULARY").length,
      color: "var(--color-secondary)",
    },
    {
      name: "Đọc hiểu",
      value: data.quizzes.filter((q) => q.skillType === "READING").length,
      color: "var(--color-info)",
    },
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
          <StatTile to="/tutor/classes" tone="warning" label="Đề xuất đổi lịch chờ duyệt" value={totalPending} />
        </div>
      </section>

      <section className="admin-card">
        <h2>Tổng quan</h2>
        <div className="stat-grid">
          <StatTile
            to="/tutor/classes"
            label="Lớp đang dạy"
            value={activeClasses.length}
            sub={`/ ${data.classes.length} tổng`}
          />
          <StatTile to="/tutor/classes" label="Học viên đang học" value={totalEnrolledStudents} />
          <StatTile to="/tutor/quizzes/results" label="Quiz đã tạo" value={data.quizzes.length} />
        </div>
      </section>

      <div className="dashboard-split">
        <section className="admin-card">
          <div className="admin-page-header dashboard-schedule-header">
            <h2>Lịch dạy sắp tới</h2>
            <Link to="/tutor/classes" className="admin-btn admin-btn--neutral dashboard-schedule-link">
              Xem tất cả
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M5 12h14m-7-7 7 7-7 7" stroke="currentColor" strokeWidth="2"
                  strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </Link>
          </div>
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
                    <td className="admin-table-cell--key admin-table-cell--wrap">
                      <Link to={`/tutor/sessions/${s.id}`}>
                        {s.className ?? "Chi tiết buổi học"}
                      </Link>
                    </td>
                    <td className="admin-table-cell--key">{formatDate(s.sessionDate)}</td>
                    <td>
                      {formatTime(s.startTime)}–{formatTime(s.endTime)}
                    </td>
                    <td>
                      <span className={`status-badge ${SCHEDULE_STATUS_BADGE_CLASS[s.status]}`}>
                        {isScheduleInProgress(s) ? "Đang diễn ra" : SCHEDULE_STATUS_LABEL[s.status]}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </DataTable>
          )}
        </section>

        <section className="admin-card">
          <h2>Đề xuất đổi lịch theo lớp</h2>
          {data.pendingByClass.length === 0 ? (
            <p className="admin-hint">Không có yêu cầu nào đang chờ duyệt.</p>
          ) : (
            <ul className="dashboard-approval-list">
              {data.pendingByClass.map((p) => (
                <li key={p.cls.id}>
                  <span>{p.cls.name}</span>
                  <span>
                    {p.pendingCount} · <Link to={`/tutor/classes/${p.cls.id}`}>Xem</Link>
                  </span>
                </li>
              ))}
            </ul>
          )}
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
          <h2>Quiz theo kỹ năng</h2>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie
                data={quizSkillBreakdown}
                dataKey="value"
                nameKey="name"
                innerRadius={55}
                outerRadius={80}
                paddingAngle={2}
                isAnimationActive={false}
              >
                {quizSkillBreakdown.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Pie>
              <Legend />
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </section>
      </div>
    </div>
  );
}
