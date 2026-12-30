import { useState } from "react";

export function useFilteredTable<T, F extends object>(rows: T[], initial: F, matches: (row: T, filters: F) => boolean, initialSize = 10) {
  const [filters, setFilters] = useState(initial);
  const [requestedPage, setPage] = useState(0);
  const [size, setPageSize] = useState(initialSize);
  const filtered = rows.filter((row) => matches(row, filters));
  const total = filtered.length;
  const totalPages = Math.ceil(total / size);
  const page = Math.min(requestedPage, Math.max(0, totalPages - 1));
  function change(values: Partial<F>) {
    setFilters((current) => ({ ...current, ...values }));
    setPage(0);
  }
  function setSize(next: number) {
    setPageSize(next);
    setPage(0);
  }
  return {
    filters, change, reset: () => change(initial), total,
    items: filtered.slice(page * size, (page + 1) * size),
    pagination: { total, totalPages, page, size, setPage, setSize, loading: false },
  };
}
