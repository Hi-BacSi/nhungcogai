"use client";

import Link from "next/link";

import type { CareReminderItem } from "@/api/care-reminders";
import { Button } from "@/components/ui/Button";

export interface CareReminderRowProps {
  item: CareReminderItem;
  onViewHistory: (reminder: CareReminderItem) => void;
}

/**
 * Một dòng/cụm thao tác trên bảng nhắc mua lại (dùng chung desktop & mobile).
 */
export function CareReminderRow({ item, onViewHistory }: CareReminderRowProps) {
  const isPending = item.status === "PENDING";

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        variant={isPending ? "primary" : "secondary"}
        size="sm"
        onClick={() => onViewHistory(item)}
      >
        {isPending ? "Cập nhật kết quả" : "Xem lịch sử"}
      </Button>
      {isPending && (
        <Button variant="secondary" size="sm" onClick={() => onViewHistory(item)}>
          Xem lịch sử
        </Button>
      )}
      <Link
        href={`/don-hang/tao?phone=${encodeURIComponent(item.customer_phone || "")}`}
        className="inline-flex items-center justify-center rounded-md font-medium"
        style={{
          paddingInline: "12px",
          paddingBlock: "8px",
          minHeight: "44px",
          fontSize: "var(--text-caption)",
          border: "1px solid var(--color-primary)",
          backgroundColor: isPending ? "var(--color-bg)" : "var(--color-primary)",
          color: isPending ? "var(--color-primary)" : "var(--color-bg)",
        }}
      >
        Tạo đơn mới
      </Link>
    </div>
  );
}

export default CareReminderRow;
