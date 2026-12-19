/**
 * Template Trang Danh sách — Đặt tại `src/web/app/(admin)/<route>/page.tsx`
 *
 * Quy ước bắt buộc:
 *  - Đủ 4 UI states: Đang tải (`loading`), Lỗi (`error`), Rỗng (`items.length === 0`), Có dữ liệu.
 *  - Dùng lại `components/ui/*` (`StateView`, `Pagination`, `Button`, `MoneyText`, `Badge`).
 *  - Giữ trang <= 200–300 dòng, hàm <= 60 dòng; nếu dài hơn phải tách component con vào
 *    `src/web/components/features/<domain>/` và import bằng alias `@/`.
 */

"use client";

import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { MoneyText } from "@/components/ui/MoneyText";
import { Pagination } from "@/components/ui/Pagination";
import { StateView } from "@/components/ui/StateView";
import { useDomainList } from "@/hooks/use-<domain>";

export default function DomainListPage() {
  const { items, meta, loading, error, setParams, refetch } = useDomainList({ page: 1, limit: 20 });

  return (
    <div className="ncg-page space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-semibold">Danh sách mục</h1>
        <Link href="/<route>/tao">
          <Button>Tạo mới</Button>
        </Link>
      </div>

      <StateView
        loading={loading}
        error={error?.message ?? null}
        isEmpty={!loading && !error && items.length === 0}
        emptyTitle="Chưa có dữ liệu"
        onRetry={() => void refetch()}
      >
        <div className="space-y-2">
          {items.map((item) => (
            <Link key={item.id} href={`/<route>/${item.id}`} className="block rounded-lg border p-3">
              <div className="flex items-center justify-between">
                <span className="font-medium">{item.name}</span>
                <MoneyText amount={item.amount_vnd} />
              </div>
            </Link>
          ))}
        </div>
        <Pagination
          page={meta.page}
          totalPages={meta.total_pages}
          onPageChange={(page) => setParams((prev) => ({ ...prev, page }))}
        />
      </StateView>
    </div>
  );
}
