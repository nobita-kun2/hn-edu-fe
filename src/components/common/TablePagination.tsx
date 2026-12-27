import { ActivePill } from "../motion/Controls";
import { useId } from "react";
import { SearchableSelect } from "./SearchableSelect";
import "./TablePagination.css";

const sizes = [5, 10, 20, 50].map((size) => ({ value: String(size), label: String(size) }));

interface TablePaginationProps {
  label: string;
  total: number;
  totalPages: number;
  page: number;
  size: number;
  loading: boolean;
  setPage: (page: number) => void;
  setSize: (size: number) => void;
}

export function TablePagination({ label, total, totalPages, page, size, loading, setPage, setSize }: TablePaginationProps) {
  const sizeId = useId();
  const pages = totalPages <= 5 ? Array.from({ length: totalPages }, (_, index) => index)
    : Array.from(new Set([0, page - 1, page, page + 1, totalPages - 1]))
      .filter((index) => index >= 0 && index < totalPages).sort((a, b) => a - b);
  const entries = pages.flatMap((index, position) =>
    position > 0 && index - pages[position - 1] > 1 ? ["gap-" + index, index] : [index]
  );
  return (
    <div className="table-pagination" aria-busy={loading}>
      <p className="admin-hint" role="status">
        {loading ? "Đang tải…" : total > 0
          ? <>Hiển thị <strong>{page * size + 1}–{Math.min((page + 1) * size, total)}</strong> của <strong>{total}</strong></>
          : "Hiển thị 0 kết quả"}
      </p>
      <nav className="table-pagination-pages" aria-label={label}>
        <button type="button" aria-label="Trang trước" disabled={loading || page === 0} onClick={() => setPage(page - 1)}>
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="m10 4-4 4 4 4" /></svg>
        </button>
        {entries.map((entry) => typeof entry === "string"
          ? <span key={entry} aria-hidden="true">…</span>
          : <button key={entry} type="button" aria-label={"Trang " + (entry + 1)}
              aria-current={page === entry ? "page" : undefined} aria-disabled={loading || undefined}
              onClick={() => { if (!loading && entry !== page) setPage(entry); }}>{page === entry && <ActivePill group={sizeId} />}{entry + 1}</button>)}
        <button type="button" aria-label="Trang sau" disabled={loading || page >= totalPages - 1} onClick={() => setPage(page + 1)}>
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="m6 4 4 4-4 4" /></svg>
        </button>
      </nav>
      <div className="table-pagination-size">
        <label htmlFor={sizeId}>Số dòng/trang</label>
        <SearchableSelect id={sizeId} aria-label="Số dòng/trang" value={String(size)}
          options={sizes} allowClear={false} onChange={(value) => setSize(Number(value))} />
      </div>
    </div>
  );
}
