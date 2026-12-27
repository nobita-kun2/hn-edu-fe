import { useEffect, useState } from "react";
import { scheduleService, type RescheduleRequest } from "../../services/scheduleService";
import { formatDate, formatDateTime, formatTime } from "../../utils/format";
import { DataTable } from "./DataTable";
import { Modal } from "./Modal";
import { LoadingIndicator } from "./LoadingIndicator";

const statuses = {
  APPROVED: ["Đã duyệt", "success"],
  REJECTED: ["Từ chối", "danger"],
  PENDING: ["Chờ duyệt", "warning"],
};

function slot(value: RescheduleRequest["oldSlot"]) {
  return `${formatDate(value.sessionDate)} · ${formatTime(value.startTime)}–${formatTime(value.endTime)}`;
}

export function RescheduleHistory({ classId }: { classId?: number }) {
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" className="admin-btn admin-btn--neutral" aria-haspopup="dialog"
      onClick={() => setOpen(true)}>Lịch sử đổi lịch</button>
    {open && <Modal title="Lịch sử đề xuất đổi lịch" onClose={() => setOpen(false)}>
      <HistoryRows key={classId} classId={classId} />
    </Modal>}
  </>;
}

function HistoryRows({ classId }: { classId?: number }) {
  const [rows, setRows] = useState<RescheduleRequest[]>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    scheduleService.history(classId).then((data) => {
      if (active) setRows(data);
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [classId]);
  if (failed) return <p role="alert">Không tải được lịch sử. Vui lòng mở lại.</p>;
  if (!rows) return <LoadingIndicator />;
  if (!rows.length) return <p className="admin-hint">Chưa có đề xuất đổi lịch.</p>;
  return <DataTable className="admin-table" caption="Các yêu cầu mới nhất xếp trước">
    <thead><tr>{["Lớp và giáo viên", "Lịch cũ → Lịch mới", "Lý do đề xuất", "Kết quả"].map(
      (label) => <th key={label} scope="col">{label}</th>)}</tr></thead>
    <tbody>{rows.map((row) => {
      const [label, tone] = statuses[row.status];
      return <tr key={row.id}>
        <td className="admin-table-cell--wrap">{row.className}<p>{row.teacherName}</p></td>
        <td>{slot(row.oldSlot)}<p>→ {slot(row.newSlot)}</p></td>
        <td className="admin-table-cell--wrap">{row.reason}<p className="admin-hint">{formatDateTime(row.requestedAt)}</p></td>
        <td className="admin-table-cell--wrap">
          <span className={`status-badge status-badge--${tone}`}>{label}</span>
          {row.reviewedAt && <p className="admin-hint">{formatDateTime(row.reviewedAt)}</p>}
          {row.rejectionReason && <p>Lý do từ chối: {row.rejectionReason}</p>}
        </td>
      </tr>;
    })}</tbody>
  </DataTable>;
}
