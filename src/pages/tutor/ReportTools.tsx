import { ProgressButton } from "../../components/motion/ProgressButton";
import { useState } from "react";
import type { ClassReport } from "../../services/quizService";
import { SearchableSelect } from "../../components/common/SearchableSelect";
import { DataTable } from "../../components/common/DataTable";

const labels = { PRESENT: "Có mặt", LATE: "Muộn", ABSENT: "Vắng" };
type Props = { report: ClassReport; className: string };

export function AttendanceHistory({ report, studentId }: { report: ClassReport; studentId?: number }) {
  const [session, setSession] = useState("");
  const sessions = new Map(report.attendance.map((item) => [item.scheduleId, item]));
  const records = new Map(report.attendance.map((item) => [`${item.scheduleId}-${item.studentId}`, item.status]));
  const students = report.students.filter((item) => !studentId || studentId === item.id);
  const dates = [...sessions.values()];
  const visible = studentId ? dates : dates.filter((item) => item.scheduleId === Number(session || dates[0]?.scheduleId));
  return <div className="report-history">
    <h3>Lịch sử điểm danh</h3>
    {!dates.length ? <p className="admin-hint">Chưa có buổi nào được điểm danh.</p> : <>
      {!studentId && <div className="admin-field">
        <label htmlFor="attendance-session">Buổi học</label>
        <SearchableSelect id="attendance-session" value={session || String(dates[0].scheduleId)}
          onChange={setSession} placeholder="Chọn buổi học"
          options={dates.map((item) => ({
            value: String(item.scheduleId), label: `${item.date} · ${item.startTime}`,
          }))} />
      </div>}
      <DataTable className="admin-table" caption="Lịch sử điểm danh">
        <thead><tr><th scope="col">{studentId ? "Buổi học" : "Học viên"}</th><th scope="col">Trạng thái</th></tr></thead>
        <tbody>{visible.flatMap((item) => students.map((student) => {
          const key = `${item.scheduleId}-${student.id}`;
          const status = records.get(key);
          const tone = status === "PRESENT" ? "success" : status === "ABSENT" ? "danger" : "warning";
          return <tr key={key}>
            <td className="admin-table-cell--key">{studentId ? `${item.date} · ${item.startTime}` : student.name}</td>
            <td>{status ? <span className={`status-badge status-badge--${tone}`}>{labels[status]}</span> : "Chưa điểm danh"}</td>
          </tr>;
        }))}</tbody>
      </DataTable>
    </>}
  </div>;
}

function tables({ report, className }: Props) {
  const names = new Map(report.students.map((s) => [s.id, s.name]));
  const titles = new Map(report.quizzes.map((q) => [q.id, q.title]));
  return [
    { title: "Tổng kết lớp", rows: [
      ["Học viên", "Có mặt", "Muộn", "Vắng", "Chuyên cần", "Đã nộp", "Chưa nộp", "Điểm TB"],
      ...report.students.map((s) => {
        const scores = report.submissions.filter((item) => item.studentUserId === s.id);
        const marked = s.present + s.late + s.absent;
        return [s.name, s.present, s.late, s.absent, marked ? `${(100 * (s.present + s.late) / marked).toFixed(1)}%` : "—",
          scores.length, report.quizzes.length - scores.length,
          scores.length ? Number((scores.reduce((sum, item) => sum + item.score, 0) / scores.length).toFixed(2)) : "—"];
      }),
    ] },
    { title: "Bài đã nộp", rows: [
      ["Học viên", "Quiz", "Điểm", "Số câu đúng", "Tổng số câu"],
      ...report.submissions.map((s) => [names.get(s.studentUserId) ?? "", titles.get(s.quizId) ?? "", s.score, s.totalCorrect, s.totalQuestions]),
    ] },
    { title: "Điểm danh", rows: [
      ["Học viên", "Ngày học", "Giờ học", "Trạng thái"],
      ...report.attendance.map((a) => [names.get(a.studentId) ?? "", a.date, a.startTime, labels[a.status]]),
    ] },
  ].map((table) => ({ ...table, heading: `${table.title} · ${className}` }));
}

async function download(props: Props, type: "Excel" | "PDF") {
  const data = tables(props);
  const file = "HNEdu-" + props.className.replace(/[^\p{L}\d -]/gu, "_");
  if (type === "Excel") {
    const { default: write } = await import("write-excel-file/browser");
    return write(data.map(({ title, rows, heading }) => ({
      sheet: title,
      columns: rows[0].map((_, i) => ({ width: i < 2 ? 34 : 16 })),
      data: [[heading], ...rows],
    }))).toFile(file + ".xlsx");
  }
  const [{ default: pdf }, { default: fonts }] = await Promise.all([
    import("pdfmake/build/pdfmake"), import("pdfmake/build/vfs_fonts"),
  ]);
  pdf.addVirtualFileSystem(fonts);
  await pdf.createPdf({
    pageOrientation: "landscape",
    defaultStyle: { fontSize: 10 },
    content: data.flatMap(({ heading, rows }) => [
      { text: heading, fontSize: 15, bold: true, margin: [0, 14, 0, 8] as [number, number, number, number] },
      { table: {
        headerRows: 1, widths: rows[0].map((_, i) => i === 0 || (rows[0][i] === "Quiz") ? "*" : "auto"),
        body: rows.map((row, i) => row.map((value) => i ? String(value) :
          { text: String(value), bold: true, fillColor: "#E8EEFF" })),
      }, layout: "lightHorizontalLines" },
    ]),
  }).download(file + ".pdf");
}

export function ExportReport(props: Props) {
  const [busy, setBusy] = useState("");
  const [failed, setFailed] = useState("");
  const [saved, setSaved] = useState("");
  return <div className="admin-actions">
    {(["Excel", "PDF"] as const).map((type) => (
      <ProgressButton busy={busy === type} outcome={saved === type ? "success" : failed === type ? "error" : undefined} type="button" key={type} disabled={!!busy || !props.report.students.length}
        className="admin-btn admin-btn--neutral" onClick={async () => {
          setBusy(type);
          setFailed("");
          setSaved("");
          try { await download(props, type); setSaved(type); }
          catch { setFailed(type); }
          finally { setBusy(""); }
        }}>{`Xuất ${type}`}</ProgressButton>
    ))}
    {failed && <span role="alert">Xuất báo cáo thất bại. Vui lòng thử lại.</span>}
  </div>;
}
