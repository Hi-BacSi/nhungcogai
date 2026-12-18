"use client";

import { Button } from "./Button";

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  total_pages: number;
}

export interface PaginationProps {
  meta: PaginationMeta | null | undefined;
  onPageChange: (nextPage: number) => void;
  disabled?: boolean;
}

/**
 * Thanh phân trang: ĐỌC TRỰC TIẾP `meta` (`page`, `limit`, `total`, `total_pages`)
 * từ API trả về — TUYỆT ĐỐI không tự tính tổng số trang ở frontend.
 */
export function Pagination({
  meta,
  onPageChange,
  disabled = false,
}: PaginationProps) {
  if (!meta || meta.total <= 0) {
    return null;
  }

  const canPrev = meta.page > 1 && !disabled;
  const canNext = meta.page < meta.total_pages && !disabled;

  return (
    <nav
      aria-label="Phân trang danh sách"
      className="flex flex-wrap items-center justify-between"
      style={{
        gap: "var(--space-lg)",
        paddingTop: "var(--space-lg)",
        borderTop: "1px solid var(--color-border)",
      }}
    >
      <p
        className="ncg-num"
        style={{
          color: "var(--color-text-muted)",
          fontSize: "var(--text-body)",
        }}
      >
        Trang {meta.page} / {meta.total_pages} · Tổng {meta.total} bản ghi (tối đa{" "}
        {meta.limit} dòng/trang)
      </p>

      <div className="flex items-center" style={{ gap: "var(--space-md)" }}>
        <Button
          variant="secondary"
          disabled={!canPrev}
          onClick={() => onPageChange(meta.page - 1)}
        >
          Trang trước
        </Button>
        <Button
          variant="secondary"
          disabled={!canNext}
          onClick={() => onPageChange(meta.page + 1)}
        >
          Trang sau
        </Button>
      </div>
    </nav>
  );
}

export default Pagination;
