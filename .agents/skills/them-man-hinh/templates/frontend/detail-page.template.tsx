/**
 * Template Trang Chi tiết — Đặt tại `src/web/app/(admin)/<route>/[id]/page.tsx`
 * Đủ 4 UI states + `ConfirmDialog` cho thao tác nhạy cảm (hủy/xóa).
 * Giữ trang <= 200–300 dòng; tách khối phụ sang `components/features/<domain>/`.
 */

"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { MoneyText } from "@/components/ui/MoneyText";
import { StateView } from "@/components/ui/StateView";

export default function DomainDetailPage() {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const loading = false;
  const error: string | null = null;
  const item = { id: 1, name: "Mẫu", amount_vnd: 35000 };

  return (
    <div className="ncg-page space-y-4">
      <StateView loading={loading} error={error} isEmpty={!item} emptyTitle="Không tìm thấy dữ liệu">
        <div className="rounded-lg border p-4 space-y-2">
          <h1 className="text-xl font-semibold">{item.name}</h1>
          <MoneyText amount={item.amount_vnd} />
          <div>
            <Button variant="danger" onClick={() => setConfirmOpen(true)}>
              Thao tác
            </Button>
          </div>
        </div>
      </StateView>

      <ConfirmDialog
        open={confirmOpen}
        title="Xác nhận thao tác"
        message="Bạn có chắc chắn muốn thực hiện?"
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => setConfirmOpen(false)}
      />
    </div>
  );
}
