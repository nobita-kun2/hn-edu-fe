import { useEffect, useState } from "react";
import { api } from "../services/api";
import type { ApiResponse } from "../types/user.types";

interface ListPage<T> {
  items: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export function useListPage<T>(path: string, filters: Record<string, string>, revision?: unknown) {
  const query = new URLSearchParams(Object.entries(filters).filter(([, value]) => value !== "")).toString();
  const [selection, setSelection] = useState({ query, page: 0, size: 10 });
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState<{
    request: string; role?: string; version: number; revision: unknown; data?: ListPage<T>;
  }>();
  const page = selection.query === query ? selection.page : 0;
  const { size } = selection;
  const params = new URLSearchParams(query);
  params.set("page", String(page));
  params.set("size", String(size));
  const request = path + "?" + params.toString();
  const role = filters.role;
  const settled = result?.request === request && result.version === version && result.revision === revision;

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void api.get<ApiResponse<ListPage<T>>>(request, { signal: controller.signal }).then(({ data }) => {
        if (controller.signal.aborted) return;
        const lastPage = Math.max(0, data.result.totalPages - 1);
        if (page > lastPage) {
          setSelection({ query, page: lastPage, size });
        } else {
          setSelection((current) => current.query === query ? current : { query, page, size });
          setResult({ request, role, revision, version, data: data.result });
        }
      }).catch(() => {
        if (!controller.signal.aborted) setResult({ request, role, revision, version });
      });
    }, 180);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [request, role, revision, version, query, page, size]);

  const canRetain = !!result?.data?.items.length && result.version === version
    && result.revision === revision && result.request.startsWith(path + "?")
    && result.role === role;

  return {
    // Keep only the previous page of this list while fetching filters or pagination.
    // Mutations and scope changes must invalidate rows immediately.
    refreshing: !settled && canRetain,
    items: settled || canRetain ? result?.data?.items ?? [] : [],
    total: result?.data?.totalElements ?? 0,
    totalPages: result?.data?.totalPages ?? 0,
    loading: !settled,
    error: settled && !result.data,
    page,
    size,
    setPage: (next: number) => setSelection({ query, page: next, size }),
    setSize: (next: number) => setSelection({ query, page: 0, size: next }),
    refresh: () => setVersion((current) => current + 1),
  };
}
