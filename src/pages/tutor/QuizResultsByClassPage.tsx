import { AnimatedTabs } from "../../components/motion/Controls";
import { Skeleton } from "../../components/motion/SkeletonHandoff";
import { QuizIntegrityPanel } from "./QuizIntegrityPanel";
import { AttendanceHistory, ExportReport } from "./ReportTools";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import { DataTable } from "../../components/common/DataTable";
import { LoadingIndicator } from "../../components/common/LoadingIndicator";
import { Modal } from "../../components/common/Modal";
import { SearchableSelect } from "../../components/common/SearchableSelect";
import { classService } from "../../services/classService";
import { quizService, type ClassReport } from "../../services/quizService";
import type { ClassEntity } from "../../types/class.types";
import { DatePicker } from "../../components/common/DatePicker";
import { formatDateTime, toIsoDate } from "../../utils/format";
import "./ClassReport.css";

function percent(count: number, total: number) {
  return total ? `${(100 * count / total).toFixed(1)}%` : "—";
}

function scores(rows: ClassReport["submissions"]) {
  if (!rows.length) return "—";
  const values = rows.map((row) => row.score);
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  return `${mean.toFixed(2)} (${Math.min(...values)}–${Math.max(...values)})`;
}

const statusLabels = { ACTIVE: "Đang hoạt động", UPCOMING: "Chuẩn bị khai giảng", CLOSED: "Đã đóng" };

function createdTime(c: ClassEntity) {
  if (!c.createdAt) return "";
  const [date, time] = formatDateTime(c.createdAt).split(" ");
  return `${toIsoDate(date)}T${time}`;
}

export function QuizResultsByClassPage() {
  const { user } = useAuth();
  const [classes, setClasses] = useState<ClassEntity[]>();
  const [failed, setFailed] = useState(false);
  const [params, setParams] = useSearchParams();
  useEffect(() => {
    let active = true;
    classService.getMyClasses().then((list) => {
      if (active) {
        setClasses([...list].sort((a, b) =>
          createdTime(b).localeCompare(createdTime(a)) || b.id - a.id
        ));
      }
    }).catch(() => {
      if (active) setFailed(true);
    });
    return () => { active = false; };
  }, []);

  if (failed) return <p role="alert">Không tải được danh sách lớp. Vui lòng tải lại trang.</p>;
  if (!classes) return <LoadingIndicator />;
  const showTeacher = user?.role !== "TEACHER";
  const teacher = showTeacher ? params.get("teacher") || "" : "";
  const status = params.get("status") || "";
  const teachers = new Map(classes.map(c => [String(c.teacherId), c.teacherName || "Giáo viên"]));
  const from = params.get("from") || "";
  const to = params.get("to") || "";
  const matches = (c: ClassEntity, t: string, s: string, start = from, end = to) => {
    if ((t && String(c.teacherId) !== t) || (s && c.status !== s)) return false;
    if (!start && !end) return true;
    if (!c.createdAt) return false;
    const date = createdTime(c).slice(0, 10);
    return (!start || date >= start) && (!end || date <= end);
  };
  const filtered = classes.filter(c => matches(c, teacher, status));
  const selected = filtered.find(c => String(c.id) === params.get("classId"))
    ?? (params.has("classId") ? undefined : filtered[0]);
  function filter(t: string, s: string, start = from, end = to) {
    const next = new URLSearchParams();
    if (t) next.set("teacher", t);
    if (s) next.set("status", s);
    if (start) next.set("from", start);
    if (end) next.set("to", end);
    if (selected && matches(selected, t, s, start, end)) {
      next.set("classId", String(selected.id));
      if (params.get("quizId")) next.set("quizId", params.get("quizId")!);
    }
    setParams(next);
  }
  return (
    <div className="admin-page">
      <h1>Tổng kết lớp</h1>
      <section className="admin-card report-filters" aria-label="Lọc lớp học">
        {showTeacher && <div className="admin-field">
          <label htmlFor="results-teacher">Giáo viên</label>
          <SearchableSelect id="results-teacher" value={teacher} ignoreAccents
            onChange={value => filter(value, status)} placeholder="Tất cả giáo viên"
            options={Array.from(teachers, ([value, label]) => ({ value, label }))} />
        </div>}
        <div className="admin-field">
          <label htmlFor="results-status">Trạng thái lớp</label>
          <SearchableSelect id="results-status" value={status}
            onChange={value => filter(teacher, value)} placeholder="Tất cả trạng thái"
            options={Object.entries(statusLabels).map(([value, label]) => ({ value, label }))} />
        </div>
        <div className="admin-field">
          <label htmlFor="results-from">Ngày tạo từ</label>
          <DatePicker id="results-from" value={from}
            onChange={value => filter(teacher, status, value, to && value > to ? "" : to)} />
        </div>
        <div className="admin-field">
          <label htmlFor="results-to">Ngày tạo đến</label>
          <DatePicker id="results-to" value={to} min={from}
            onChange={value => filter(teacher, status, from, value)} />
        </div>
        <div className="admin-field report-class-field">
          <label htmlFor="results-class">Lớp học ({filtered.length})</label>
          <SearchableSelect id="results-class" value={String(selected?.id ?? "")}
            ignoreAccents allowClear={false} disabled={!filtered.length}
            onChange={value => {
              const next = new URLSearchParams(params);
              next.set("classId", value);
              next.delete("quizId");
              setParams(next);
            }}
            options={filtered.map(c => ({
              value: String(c.id),
              label: [c.name, statusLabels[c.status], c.createdAt && formatDateTime(c.createdAt).slice(0, 10),
                showTeacher && c.teacherName].filter(Boolean).join(" · "),
            }))}
            placeholder={!classes.length ? "Bạn chưa có lớp học nào" : filtered.length ? "Chọn lớp" : "Không có lớp phù hợp"} />
        </div>
        <button type="button" className="admin-btn admin-btn--neutral" disabled={!teacher && !status && !from && !to}
          onClick={() => filter("", "", "", "")}>Xoá bộ lọc</button>
      </section>
      {selected && <Report key={selected.id} classId={selected.id} className={selected.name} />}
    </div>
  );
}

function PersonalReport({ report }: { report: ClassReport }) {
  const student = report.students[0];
  if (!student) return <p className="admin-hint">Chưa có dữ liệu tổng kết.</p>;
  const results = new Map(report.submissions.map(row => [row.quizId, row]));
  return <div className="class-report">
    <section className="admin-card">
      <h2>Kết quả của {student.name}</h2>
      <dl className="report-metrics">
        <div><dt>Có mặt</dt><dd>{student.present}</dd></div>
        <div><dt>Đi muộn</dt><dd>{student.late}</dd></div>
        <div><dt>Vắng</dt><dd>{student.absent}</dd></div>
        <div><dt>Quiz đã nộp</dt><dd>{results.size}/{report.quizzes.length}</dd></div>
      </dl>
      <AttendanceHistory report={report} studentId={student.id} />
    </section>
    <section className="admin-card">
      <h2>Kết quả quiz</h2>
      {!report.quizzes.length ? <p className="admin-hint">Lớp chưa có quiz.</p> :
        <DataTable className="admin-table" caption="Kết quả quiz cá nhân">
          <thead><tr><th scope="col">Quiz</th><th scope="col">Số câu đúng</th><th scope="col">Điểm</th><th scope="col">Kết quả</th></tr></thead>
          <tbody>{report.quizzes.map(quiz => {
            const result = results.get(quiz.id);
            return <tr key={quiz.id}>
              <td className="admin-table-cell--key">{quiz.title}</td>
              <td>{result ? `${result.totalCorrect}/${result.totalQuestions}` : "—"}</td>
              <td>{result?.score ?? "—"}</td>
              <td>{result ? <Link className="admin-btn admin-btn--neutral" to={`/student/quizzes/${quiz.id}/result`}>Xem bài</Link> : "Chưa nộp"}</td>
            </tr>;
          })}</tbody>
        </DataTable>}
    </section>
  </div>;
}

function Report({ classId, className }: { classId: number; className: string }) {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const [report, setReport] = useState<ClassReport>();
  const [failed, setFailed] = useState(false);
  const [studentId, setStudentId] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  useEffect(() => {
    let active = true;
    quizService.getClassReport(classId).then((value) => {
      if (active) { setReport(value); setFailed(false); }
    }).catch(() => {
      if (active) setFailed(true);
    }).finally(() => {
      if (active) setRefreshing(false);
    });
    return () => { active = false; };
  }, [classId, refresh]);

  const requested = params.get("quizId");
  const hasReport = report !== undefined;
  useEffect(() => {
    if (hasReport && requested) document.getElementById("quiz-results")?.scrollIntoView();
  }, [hasReport, requested]);

  if (failed && !report) return <p role="alert">Không tải được kết quả lớp. Vui lòng tải lại trang.</p>;
  if (!report) return <LoadingIndicator />;
  if (user?.role === "STUDENT") return <PersonalReport report={report} />;
  const { students, quizzes } = report;
  const names = new Map(students.map((student) => [student.id, student.name]));
  const grouped = new Map<number, ClassReport["submissions"]>();
  for (const row of report.submissions) {
    const list = grouped.get(row.studentUserId) ?? [];
    list.push(row);
    grouped.set(row.studentUserId, list);
  }
  const attended = students.reduce((sum, row) => sum + row.present + row.late, 0);
  const marked = attended + students.reduce((sum, row) => sum + row.absent, 0);
  const selectedQuizId = requested === null ? quizzes[0]?.id ?? null
    : quizzes.find((quiz) => String(quiz.id) === requested)?.id ?? null;
  const submissions = report.submissions.filter((row) => row.quizId === selectedQuizId);
  const statistics = report.questions.filter((row) => row.quizId === selectedQuizId);
  const personal = grouped.get(Number(studentId)) ?? [];
  const results = new Map(personal.map((row) => [row.quizId, row]));

  return (
    <div className="class-report">
      <section className="admin-card">
        <div className="report-toolbar">
          <h2>Tổng kết lớp</h2>
          <ExportReport report={report} className={className} />
        </div>
        <dl className="report-metrics">
          <div><dt>Học viên</dt><dd>{students.length}</dd></div>
          <div><dt>Chuyên cần</dt><dd>{percent(attended, marked)}</dd></div>
          <div><dt>Đã nộp / Được giao</dt><dd>{report.submissions.length} / {students.length * quizzes.length}</dd></div>
          <div><dt>Điểm TB (min–max)</dt><dd>{scores(report.submissions)}</dd></div>
        </dl>
        <p className="admin-hint">Chuyên cần tính cả đi muộn và bỏ qua lượt chưa điểm danh. Điểm tính trên bài đã nộp, thang 100.</p>
        {students.length > 0 && <p className="admin-hint">Chọn tên học viên để xem điểm và lịch sử điểm danh.</p>}
        {students.length === 0 ? <p>Lớp chưa có học viên.</p> : (
          <div className="admin-table-wrap">
            <DataTable className="admin-table" caption="Tổng kết theo học viên">
              <thead><tr>
                <th scope="col">Học viên</th><th scope="col">Chuyên cần</th>
                <th scope="col">Đã nộp</th><th scope="col">Chưa nộp</th>
                <th scope="col">Điểm TB (thấp–cao)</th>
              </tr></thead>
              <tbody>{students.map((student) => {
                const rows = grouped.get(student.id) ?? [];
                const visits = student.present + student.late;
                return (
                  <tr key={student.id}>
                    <td className="admin-table-cell--key">
                      <button type="button" className="admin-btn admin-btn--neutral"
                        aria-haspopup="dialog"
                        onClick={() => setStudentId(String(student.id))}>{student.name}</button>
                    </td>
                    <td>{percent(visits, visits + student.absent)}</td>
                    <td>{rows.length}</td><td>{quizzes.length - rows.length}</td>
                    <td>{scores(rows)}</td>
                  </tr>
                );
              })}</tbody>
            </DataTable>
          </div>
        )}
        {studentId && (
          <Modal title={`Kết quả của ${names.get(Number(studentId))}`} onClose={() => setStudentId("")}>
            <div className="report-personal">
              {quizzes.length === 0 && <p>Lớp chưa có quiz.</p>}
              {quizzes.map((quiz) => (
                <p key={quiz.id}><span>{quiz.title}</span>
                  <strong>{results.has(quiz.id) ? `${results.get(quiz.id)?.score}/100` : "Chưa nộp"}</strong>
                </p>
              ))}
            </div>
            <AttendanceHistory report={report} studentId={Number(studentId)} />
          </Modal>
        )}
      </section>
      <section className="admin-card"><AttendanceHistory report={report} /></section>
      <section id="quiz-results" className="admin-card admin-field">
        <label htmlFor="results-quiz">Kết quả từng quiz</label>
        <SearchableSelect id="results-quiz" value={String(selectedQuizId ?? "")}
          onChange={(quizId) => setParams({ ...Object.fromEntries(params), classId: String(classId), quizId })}
          options={quizzes.map((quiz) => ({
            value: String(quiz.id), label: quiz.shared ? `${quiz.title} (Khoá học)` : quiz.title,
          }))}
          placeholder={quizzes.length ? "Chọn quiz" : "Lớp chưa có quiz"} disabled={!quizzes.length} />
      </section>
      {selectedQuizId !== null && (
        <AnimatedTabs label="Chi tiết kết quả quiz" tabs={[
          { title: "Bài nộp (" + submissions.length + ")", content: (
          <section className="admin-card">
            <div className="report-toolbar">
              <h2>Bài nộp ({submissions.length})</h2>
              <button type="button" className="admin-btn admin-btn--neutral" disabled={refreshing}
                onClick={() => { setRefreshing(true); setFailed(false); setRefresh(value => value + 1); }}>
                {refreshing ? "Đang làm mới…" : "Làm mới"}
              </button>
            </div>
            {failed && <p className="form-error" role="alert">Không làm mới được bài nộp. Dữ liệu cũ vẫn được hiển thị.</p>}
            <div aria-busy={refreshing}>
              {refreshing ? <Skeleton shape="table" label="Đang làm mới bài nộp…" /> : submissions.length === 0 ? (
                <p className="admin-hint">Chưa có học viên nào nộp bài.</p>
              ) : (
                <div className="admin-table-wrap">
                  <DataTable className="admin-table" caption={<>Bài nộp ({submissions.length})</>}>
                    <thead>
                      <tr>
                        <th scope="col">Học viên</th>
                        <th scope="col">Điểm</th>
                        <th scope="col">Số câu đúng</th>
                        <th scope="col">Nộp lúc</th>
                      </tr>
                    </thead>
                    <tbody>
                      {submissions.map((s) => (
                        <tr key={s.id}>
                          <td className="admin-table-cell--key">{names.get(s.studentUserId)}</td>
                          <td className="num">{s.score}</td>
                          <td className="num">
                            {s.totalCorrect}/{s.totalQuestions}
                          </td>
                          <td>{formatDateTime(s.submittedAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </DataTable>
                </div>
              )}
            </div>
          </section>
          ) },
          { title: "Giám sát bài thi", content: <QuizIntegrityPanel key={`${classId}:${selectedQuizId}`} classId={classId} quizId={selectedQuizId} /> },
          { title: "Thống kê câu hỏi", content: (
          <section className="admin-card">
            <h2>Thống kê theo câu hỏi</h2>
            {statistics.length === 0 ? (
              <p className="admin-hint">Chưa có dữ liệu thống kê.</p>
            ) : (
              <div className="admin-table-wrap">
                <DataTable className="admin-table" caption={<>Thống kê theo câu hỏi</>}>
                  <thead>
                    <tr>
                      <th scope="col">Câu hỏi</th>
                      <th scope="col">Lượt nộp</th>
                      <th scope="col">Số đúng</th>
                      <th scope="col">Tỉ lệ đúng</th>
                    </tr>
                  </thead>
                  <tbody>
                    {statistics.map((stat) => (
                      <tr key={stat.questionId}>
                        <td className="admin-table-cell--key admin-table-cell--wrap">{stat.questionText}</td>
                        <td className="num">{stat.totalSubmissions}</td>
                        <td className="num">{stat.totalCorrect}</td>
                        <td className="num">{percent(stat.totalCorrect, stat.totalSubmissions)}</td>
                      </tr>
                    ))}
                  </tbody>
                </DataTable>
              </div>
            )}
          </section>
          ) },
        ]} />
      )}
    </div>
  );
}
