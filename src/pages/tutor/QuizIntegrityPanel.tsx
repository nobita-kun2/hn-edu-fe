import { useEffect, useState } from "react";
import { DataTable } from "../../components/common/DataTable";
import { LoadingIndicator } from "../../components/common/LoadingIndicator";
import { Skeleton } from "../../components/motion/SkeletonHandoff";
import { Modal } from "../../components/common/Modal";
import { quizIntegrityService, type IntegrityDetail, type IntegritySummary } from "../../services/quizIntegrityService";
import { integrityLabels } from "../../utils/quizIntegrity";
import { formatDateTime } from "../../utils/format";

const statuses = { NOT_STARTED: "Chưa bắt đầu", IN_PROGRESS: "Đang làm", SUBMITTED: "Đã nộp" };

export function QuizIntegrityPanel({ classId, quizId }: { classId: number; quizId: number }) {
  const [rows, setRows] = useState<IntegritySummary[]>();
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState(false);
  const [selected, setSelected] = useState<IntegritySummary | null>(null);
  const [refresh, setRefresh] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  useEffect(() => {
    let active = true;
    let loading = false;
    async function load() {
      if (loading) return;
      loading = true;
      try {
        const data = await quizIntegrityService.summaries(classId, quizId);
        if (active) { setRows(data); setFailed(false); }
      } catch {
        if (active) setFailed(true);
      } finally {
        loading = false;
        if (active) setRefreshing(false);
      }
    }
    void load();
    const timer = window.setInterval(load, 15000);
    return () => { active = false; clearInterval(timer); };
  }, [classId, quizId, refresh]);
  const visible = rows?.filter(row => !filter || row.eventCount > 0);
  const loading = refreshing || (!rows && !failed);
  return <section className="admin-card">
    <div className="report-toolbar">
      <h2>Giám sát bài thi</h2>
      <button type="button" className="admin-btn admin-btn--neutral" disabled={loading}
        onClick={() => { setRefreshing(true); setFailed(false); setRefresh(v => v + 1); }}>
        {loading ? "Đang làm mới…" : "Làm mới"}
      </button>
    </div>
    <label><input type="checkbox" checked={filter} onChange={e => setFilter(e.target.checked)} /> Chỉ học viên có cảnh báo</label>
    {failed && <p className="form-error" role="alert">Không tải được dữ liệu giám sát. Dữ liệu đang hiển thị có thể chưa cập nhật.</p>}
    <div aria-busy={loading}>
      {loading ? <Skeleton shape="table" label="Đang tải giám sát bài thi…" /> : visible && (visible.length === 0 ? <p className="admin-hint">{filter ? "Chưa có cảnh báo được ghi nhận." : "Chưa có học viên trong lớp."}</p> :
        <div className="admin-table-wrap"><DataTable className="admin-table" caption="Giám sát bài thi theo học viên">
          <thead><tr><th scope="col">Học viên</th><th scope="col">Trạng thái</th><th scope="col">Cảnh báo</th><th scope="col">Server nhận lần cuối</th><th scope="col">Chi tiết</th></tr></thead>
          <tbody>{visible.map(row => <tr key={row.studentUserId}>
            <td className="admin-table-cell--key">{row.studentName}</td>
            <td>{statuses[row.status]}</td>
            <td><span className={`status-badge ${row.eventCount ? "status-badge--warning" : "status-badge--info"}`}>{row.eventCount}{row.eventCount >= 1000 ? " (giới hạn)" : ""}</span></td>
            <td>{row.lastReceivedAt ? formatDateTime(row.lastReceivedAt) : "—"}</td>
            <td>{row.attemptId !== null ? <button type="button" className="admin-btn admin-btn--neutral" onClick={() => setSelected(row)} aria-haspopup="dialog">Xem nhật ký</button> : "—"}</td>
          </tr>)}</tbody>
        </DataTable></div>)}
    </div>
    {selected && selected.attemptId !== null && <IntegrityTimeline key={selected.attemptId} classId={classId} quizId={quizId} attemptId={selected.attemptId} name={selected.studentName} onClose={() => setSelected(null)} />}
  </section>;
}

function IntegrityTimeline({ classId, quizId, attemptId, name, onClose }: { classId: number; quizId: number; attemptId: number; name: string; onClose: () => void }) {
  const [events, setEvents] = useState<IntegrityDetail[]>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    quizIntegrityService.details(classId, quizId, attemptId).then(value => { if (active) setEvents(value); }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [classId, quizId, attemptId]);
  return <Modal title={`Nhật ký cảnh báo: ${name}`} onClose={onClose}>
    {failed ? <p className="form-error" role="alert">Không tải được nhật ký. Vui lòng đóng và mở lại.</p> : !events ? <LoadingIndicator /> : !events.length ? <p>Chưa có cảnh báo được ghi nhận.</p> :
      <div className="admin-table-wrap"><DataTable className="admin-table" caption="Chi tiết các cảnh báo">
        <thead><tr><th scope="col">Hành vi</th><th scope="col">Thiết bị báo</th><th scope="col">Server nhận</th></tr></thead>
        <tbody>{events.map(event => <tr key={event.eventId}><td>{integrityLabels[event.type]}</td><td>{formatDateTime(event.occurredAt)}</td><td>{formatDateTime(event.receivedAt)}</td></tr>)}</tbody>
      </DataTable></div>}
  </Modal>;
}
