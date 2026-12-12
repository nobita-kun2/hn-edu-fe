import { DataTable } from "../../components/common/DataTable";
import { useCallback, useEffect, useState } from "react";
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
import { LoadingIndicator } from "../../components/common/LoadingIndicator";
import { SearchableSelect } from "../../components/common/SearchableSelect";
import { classService } from "../../services/classService";
import { tuitionService } from "../../services/tuitionService";
import type { ClassEntity } from "../../types/class.types";
import type { TuitionPayment } from "../../types/tuition.types";
import { formatCurrency } from "../../utils/format";

function getErrorMessage(err: unknown, fallback: string): string {
  return isAxiosError(err)
    ? ((err.response?.data as { message?: string; } | undefined)?.message ?? fallback)
    : fallback;
}

function sum(amounts: number[]): number {
  return amounts.reduce((s, a) => s + a, 0);
}

export function RevenueReportPage() {
  const [payments, setPayments] = useState<TuitionPayment[]>([]);
  const [classes, setClasses] = useState<ClassEntity[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [filters, setFilters] = useState({ classId: "", period: "" });

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [classList, paymentList] = await Promise.all([
        classService.getClasses(),
        tuitionService.getPayments(),
      ]);
      setClasses(classList);
      setPayments(paymentList);
    } catch (err) {
      setLoadError(getErrorMessage(err, "Không tải được dữ liệu báo cáo. Vui lòng thử lại."));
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
        <h1>Báo cáo thu học phí</h1>
        <LoadingIndicator />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="admin-page">
        <h1>Báo cáo thu học phí</h1>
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

  const filteredPayments = payments.filter((p) => {
    if (filters.classId && String(p.classId) !== filters.classId) return false;
    if (filters.period && p.period !== filters.period) return false;
    return true;
  });

  const totalPaid = sum(filteredPayments.filter((p) => p.status === "PAID").map((p) => p.amount));
  const totalPending = sum(filteredPayments.filter((p) => p.status === "PENDING").map((p) => p.amount));
  const totalOverdue = sum(filteredPayments.filter((p) => p.status === "OVERDUE").map((p) => p.amount));

  const statusBreakdown = [
    { name: "Đã thu", value: totalPaid, color: "var(--color-success)" },
    { name: "Chờ thu", value: totalPending, color: "var(--color-warning)" },
    { name: "Quá hạn", value: totalOverdue, color: "var(--color-danger)" },
  ];

  const periodMap = new Map<string, number>();
  for (const p of filteredPayments) {
    if (p.status !== "PAID") continue;
    periodMap.set(p.period, (periodMap.get(p.period) ?? 0) + p.amount);
  }
  const revenueByPeriod = [...periodMap.entries()]
    .map(([period, amount]) => ({ period, amount }))
    .sort((a, b) => a.period.localeCompare(b.period));

  const classMap = new Map<number, { classId: number; className: string; paid: number; pending: number; overdue: number; }>();
  for (const p of filteredPayments) {
    const entry = classMap.get(p.classId) ?? {
      classId: p.classId,
      className: p.className,
      paid: 0,
      pending: 0,
      overdue: 0,
    };
    if (p.status === "PAID") entry.paid += p.amount;
    else if (p.status === "PENDING") entry.pending += p.amount;
    else entry.overdue += p.amount;
    classMap.set(p.classId, entry);
  }
  const byClass = [...classMap.values()];

  return (
    <div className="admin-page">
      <h1>Báo cáo thu học phí</h1>

      <section className="admin-card">
        <h2>Lọc</h2>
        <div className="admin-form-grid">
          <div className="admin-field">
            <label htmlFor="report-class">Lớp học</label>
            <SearchableSelect
              id="report-class"
              value={filters.classId}
              onChange={(v) => setFilters((f) => ({ ...f, classId: v }))}
              options={classes.map((c) => ({ value: String(c.id), label: c.name }))}
              placeholder="-- Tất cả lớp học --"
            />
          </div>

          <div className="admin-field">
            <label htmlFor="report-period">Kỳ thanh toán</label>
            <input
              id="report-period"
              type="text"
              placeholder="VD: Tháng 10/2026"
              value={filters.period}
              onChange={(e) => setFilters((f) => ({ ...f, period: e.target.value }))}
            />
          </div>
        </div>
      </section>

      <section className="admin-card">
        <h2>Tổng quan</h2>
        <div className="stat-grid">
          <div className="stat-tile">
            <span className="stat-tile-label">Đã thu</span>
            <span className="stat-tile-value">{formatCurrency(totalPaid)}</span>
          </div>
          <div className="stat-tile stat-tile--warning">
            <span className="stat-tile-label">Chờ thu</span>
            <span className="stat-tile-value">{formatCurrency(totalPending)}</span>
          </div>
          <div className="stat-tile stat-tile--warning">
            <span className="stat-tile-label">Quá hạn</span>
            <span className="stat-tile-value">{formatCurrency(totalOverdue)}</span>
          </div>
          <div className="stat-tile">
            <span className="stat-tile-label">Tổng số bản ghi</span>
            <span className="stat-tile-value">{filteredPayments.length}</span>
          </div>
        </div>
      </section>

      <div className="dashboard-split">
        <section className="admin-card">
          <h2>Tỷ trọng theo trạng thái</h2>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie
                data={statusBreakdown}
                dataKey="value"
                nameKey="name"
                innerRadius={55}
                outerRadius={80}
                paddingAngle={2}
                isAnimationActive={false}
              >
                {statusBreakdown.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Pie>
              <Legend />
              <Tooltip formatter={(value) => formatCurrency(Number(value))} />
            </PieChart>
          </ResponsiveContainer>
        </section>

        <section className="admin-card">
          <h2>Đã thu theo kỳ</h2>
          {revenueByPeriod.length === 0 ? (
            <p className="admin-hint">Chưa có dữ liệu đã thu.</p>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={revenueByPeriod}>
                <XAxis dataKey="period" />
                <YAxis tickFormatter={(v: number) => formatCurrency(v)} width={90} />
                <Tooltip formatter={(value) => formatCurrency(Number(value))} />
                <Bar dataKey="amount" fill="var(--color-success)" name="Đã thu" isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </section>
      </div>

      <section className="admin-card">
        <h2>Công nợ theo lớp ({byClass.length})</h2>
        {byClass.length === 0 ? (
          <p className="admin-hint">Không có dữ liệu.</p>
        ) : (
          <div className="admin-table-wrap">
            <DataTable className="admin-table" caption={<>Công nợ theo lớp ({byClass.length})</>}>
              <thead>
                <tr>
                  <th scope="col">Lớp</th>
                  <th scope="col">Đã thu</th>
                  <th scope="col">Chờ thu</th>
                  <th scope="col">Quá hạn</th>
                  <th scope="col">Tổng</th>
                </tr>
              </thead>
              <tbody>
                {byClass.map((c) => (
                  <tr key={c.classId}>
                    <td className="admin-table-cell--key">{c.className}</td>
                    <td className="num">{formatCurrency(c.paid)}</td>
                    <td className="num">{formatCurrency(c.pending)}</td>
                    <td className="num">{formatCurrency(c.overdue)}</td>
                    <td className="num">{formatCurrency(c.paid + c.pending + c.overdue)}</td>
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
