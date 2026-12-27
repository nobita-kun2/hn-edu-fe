import { DataTable } from "../../components/common/DataTable";
import { mapConcurrent } from "../../utils/mapConcurrent";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { isAxiosError } from "axios";
import { Line, LineChart, XAxis, YAxis, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { classService } from "../../services/classService";
import { scheduleService } from "../../services/scheduleService";
import { quizService } from "../../services/quizService";
import { LoadingIndicator } from "../../components/common/LoadingIndicator";
import type { ClassEntity, Schedule, ScheduleStatus } from "../../types/class.types";
import type { Quiz } from "../../types/quiz.types";
import { compareSchedules, formatDate, formatTime, formatDateTime, toIsoDate } from "../../utils/format";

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

interface QuizByClass {
  cls: ClassEntity;
  notDoneCount: number;
}

interface DashboardData {
  classes: ClassEntity[];
  upcomingSchedules: Schedule[];
  quizByClass: QuizByClass[];
  quizzes: Quiz[];
}

async function loadDashboardData(): Promise<DashboardData> {
  const [classes, upcomingSchedules] = await Promise.all([
    classService.getMyClasses(),
    scheduleService.getUpcoming(),
  ]);

  if (classes.length === 0) {
    return { classes, upcomingSchedules, quizByClass: [], quizzes: [] };
  }

  const quizzesPerClass = await mapConcurrent(classes, (c) => quizService.getQuizzesByClass(c.id));

  const quizByClass = classes
    .map((cls, i) => ({
      cls,
      notDoneCount: quizzesPerClass[i].filter((q) => !q.submitted).length,
    }))
    .filter((p) => p.notDoneCount > 0);

  return { classes, upcomingSchedules, quizByClass, quizzes: [...new Map(quizzesPerClass.flat().map((quiz) => [quiz.id, quiz])).values()] };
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

export function StudentDashboardPage() {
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
          <p className="admin-hint">Bạn chưa đăng ký lớp học nào.</p>
        </div>
      </div>
    );
  }

  const activeClasses = data.classes.filter((c) => c.status === "ACTIVE");
  const doneQuizzes = data.quizzes.filter((q) => q.submitted);
  const notDoneCount = data.quizzes.length - doneQuizzes.length;
  const avgScore =
    doneQuizzes.length > 0
      ? Math.round(doneQuizzes.reduce((sum, q) => sum + (q.score ?? 0), 0) / doneQuizzes.length)
      : null;

  const quizProgressBreakdown = [
    { name: "Đã làm", value: doneQuizzes.length, color: "var(--color-success)" },
    { name: "Chưa làm", value: notDoneCount, color: "var(--color-warning)" },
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
        <h2>Cần làm</h2>
        <div className="stat-grid">
          <StatTile to="/student/classes" tone="warning" label="Quiz chưa làm" value={notDoneCount} />
        </div>
      </section>

      <section className="admin-card">
        <h2>Tổng quan</h2>
        <div className="stat-grid">
          <StatTile
            to="/student/classes"
            label="Lớp đang học"
            value={activeClasses.length}
            sub={`/ ${data.classes.length} tổng`}
          />
          <StatTile to="/student/classes" label="Quiz đã làm" value={doneQuizzes.length} />
          <StatTile
            to="/student/classes"
            label="Điểm trung bình"
            value={avgScore === null ? "—" : avgScore}
            sub={avgScore === null ? undefined : "/ 100"}
          />
        </div>
      </section>

      <div className="dashboard-split">
        <section className="admin-card">
          <h2>Lịch học sắp tới</h2>
          {upcomingRows.length === 0 ? (
            <p className="admin-hint">Chưa có lịch học sắp tới.</p>
          ) : (
            <DataTable className="admin-table" caption={<>Lịch học sắp tới</>}>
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
          <Link to="/student/classes" className="admin-hint">
            Xem tất cả →
          </Link>
        </section>

        <section className="admin-card">
          <h2 id="pending-quizzes" tabIndex={-1}>Quiz chưa làm theo lớp</h2>
          {data.quizByClass.length === 0 ? (
            <p className="admin-hint">Bạn đã làm hết quiz được giao.</p>
          ) : (
            <ul className="dashboard-approval-list">
              {data.quizByClass.map((p) => (
                <li key={p.cls.id}>
                  <span>{p.cls.name}</span>
                  <span>
                    {p.notDoneCount} · <Link to={`/student/classes/${p.cls.id}/quizzes`}>Xem</Link>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <ScoreTrend quizzes={doneQuizzes} />
      <div className="dashboard-split">
        <section className="admin-card">
          <h2>Tiến độ Quiz</h2>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie
                data={quizProgressBreakdown}
                dataKey="value"
                nameKey="name"
                innerRadius={55}
                outerRadius={80}
                paddingAngle={2}
                isAnimationActive={false}
              >
                {quizProgressBreakdown.map((entry) => (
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

function ScoreTrend({ quizzes }: { quizzes: Quiz[] }) {
  const points = quizzes.flatMap((quiz) => {
    if (!quiz.submittedAt || quiz.score == null) return [];
    const time = formatDateTime(quiz.submittedAt);
    return [{ id: quiz.id, title: quiz.title, time, score: quiz.score,
      key: toIsoDate(time.slice(0, 10)) + time.slice(10) }];
  }).sort((a, b) => a.key.localeCompare(b.key) || a.id - b.id);
  const last = points.at(-1);
  const previous = points.at(-2);
  const delta = last && previous ? Number((last.score - previous.score).toFixed(2)) : 0;
  return <section className="admin-card">
    <h2>Điểm quiz theo thời gian</h2>
    {!last ? <p className="admin-hint">Điểm sẽ xuất hiện sau khi bạn nộp bài đầu tiên.</p> : <>
      <p>Gần nhất · <strong>{last.score}/100</strong> · {last.title}</p>
      {previous && <>
        <p className="admin-hint">{delta === 0 ? "Bằng điểm bài trước" :
          `${delta > 0 ? "Tăng" : "Giảm"} ${Math.abs(delta)} điểm so với bài trước`}</p>
        <ResponsiveContainer width="100%" height={240}>
          <LineChart data={points} margin={{ top: 14, right: 18, left: 0, bottom: 6 }}>
            <CartesianGrid stroke="currentColor" strokeOpacity={0.12} vertical={false} />
            <XAxis dataKey="time" tickFormatter={(time: string) => time.slice(0, 5)}
              stroke="currentColor" minTickGap={24} fontSize={12} />
            <YAxis domain={[0, 100]} stroke="currentColor" width={38} fontSize={12} />
            <Tooltip contentStyle={{ color: "#20203a" }} labelFormatter={(label, items) =>
              `${label} · ${items[0]?.payload?.title ?? ""}`} />
            <Line name="Điểm" dataKey="score" stroke="var(--color-primary)" strokeWidth={3}
              dot={{ r: 4 }} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </>}
      <details>
        <summary style={{ cursor: "pointer", paddingBlock: 10 }}>Xem điểm từng bài ({points.length})</summary>
        <DataTable className="admin-table" caption="Điểm theo thời gian nộp bài">
          <thead><tr><th scope="col">Quiz</th><th scope="col">Nộp lúc</th><th scope="col">Điểm</th></tr></thead>
          <tbody>{points.map((item) => <tr key={item.id}>
            <td><Link to={`/student/quizzes/${item.id}/result`}>{item.title}</Link></td>
            <td>{item.time}</td><td>{item.score}</td>
          </tr>)}</tbody>
        </DataTable>
      </details>
    </>}
  </section>;
}
