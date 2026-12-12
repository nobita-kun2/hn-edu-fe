import { DataTable } from "../../components/common/DataTable";
import { useCallback, useEffect, useState } from "react";
import { isAxiosError } from "axios";
import { LoadingIndicator } from "../../components/common/LoadingIndicator";
import { profileService } from "../../services/profileService";
import type { TuitionPayment, TuitionPaymentStatus } from "../../types/tuition.types";
import { formatCurrency, formatDate } from "../../utils/format";

const STATUS_LABEL: Record<TuitionPaymentStatus, string> = {
  PAID: "Đã thanh toán",
  PENDING: "Chờ thanh toán",
  OVERDUE: "Quá hạn",
};

const STATUS_BADGE_CLASS: Record<TuitionPaymentStatus, string> = {
  PAID: "status-badge--success",
  PENDING: "status-badge--warning",
  OVERDUE: "status-badge--danger",
};

function getErrorMessage(err: unknown, fallback: string): string {
  return isAxiosError(err)
    ? ((err.response?.data as { message?: string; } | undefined)?.message ?? fallback)
    : fallback;
}

export function StudentTuitionPage() {
  const [payments, setPayments] = useState<TuitionPayment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      setPayments(await profileService.getMyPayments());
    } catch (err) {
      setLoadError(getErrorMessage(err, "Không tải được lịch sử học phí. Vui lòng thử lại."));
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
        <h1>Học phí của tôi</h1>
        <LoadingIndicator />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="admin-page">
        <h1>Học phí của tôi</h1>
        <div className="admin-card">
          <p className="form-error" role="alert">
            {loadError}
          </p>
          <button type="button" className="admin-btn admin-btn--primary" onClick={loadData}>
            Thử lại
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-page">
      <h1>Học phí của tôi</h1>

      <section className="admin-card">
        <h2>Lịch sử học phí ({payments.length})</h2>
        {payments.length === 0 ? (
          <p className="admin-hint">Bạn chưa có bản ghi học phí nào.</p>
        ) : (
          <div className="admin-table-wrap">
            <DataTable className="admin-table" caption={<>Lịch sử học phí ({payments.length})</>}>
              <thead>
                <tr>
                  <th scope="col">Lớp</th>
                  <th scope="col">Kỳ</th>
                  <th scope="col">Số tiền</th>
                  <th scope="col">Ngày thanh toán</th>
                  <th scope="col">Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td className="admin-table-cell--key">{p.className}</td>
                    <td>{p.period}</td>
                    <td className="num">{formatCurrency(p.amount)}</td>
                    <td>{p.paymentDate ? formatDate(p.paymentDate) : "—"}</td>
                    <td>
                      <span className={`status-badge ${STATUS_BADGE_CLASS[p.status]}`}>
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                          <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" />
                        </svg>
                        {STATUS_LABEL[p.status]}
                      </span>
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
