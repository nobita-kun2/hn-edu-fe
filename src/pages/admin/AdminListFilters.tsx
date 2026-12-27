import { ExpandableSearch } from "../../components/motion/Controls";
import { useId, type ReactNode } from "react";

interface AdminListFiltersProps {
  label: string;
  query: string;
  onQueryChange: (query: string) => void;
  onReset: () => void;
  count: number;
  children?: ReactNode;
}

export function AdminListFilters({ label, query, onQueryChange, onReset, count, children }: AdminListFiltersProps) {
  const id = useId();
  return (
    <div className="admin-form admin-list-filters" role="search" aria-label={label}>
      <div className="admin-form-grid">
        <div className="admin-field">
          <label htmlFor={id}>{label}</label>
          <ExpandableSearch id={id} type="search" value={query} onChange={(event) => onQueryChange(event.target.value)} />
        </div>
        {children}
      </div>
      <div className="admin-form-actions">
        <button className="admin-btn admin-btn--neutral" type="button" onClick={onReset}>Xoá bộ lọc</button>
        <p className="admin-hint" role="status">{count} kết quả</p>
      </div>
    </div>
  );
}
