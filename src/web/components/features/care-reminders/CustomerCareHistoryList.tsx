"use client";

import type { CustomerCareLogItem } from "@/api/care-reminders";
import {
  formatReminderDate,
  getOutcomeLabel,
} from "@/components/features/care-reminders/care-reminder-utils";
import { Badge } from "@/components/ui/Badge";
import { formatIsoDateVn } from "@/lib/date-vn";

export interface CustomerCareHistoryListProps {
  logs: CustomerCareLogItem[];
}

function getOutcomeTone(code: string): "success" | "warning" | "danger" | "neutral" {
  if (code === "REORDERED" || code === "CARE_RESUMED") return "success";
  if (code === "STILL_HAS_STOCK" || code === "NOTE_ADDED") return "warning";
  if (code === "TASTE_MISMATCH") return "danger";
  return "neutral";
}

/**
 * Danh sách lịch sử chăm sóc của khách (ngày gọi, người gọi, kết quả, ghi chú).
 */
export function CustomerCareHistoryList({ logs }: CustomerCareHistoryListProps) {
  if (logs.length === 0) {
    return (
      <SheetEmpty
        title="Chưa có lịch sử chăm sóc nào"
        description="Các lần cập nhật kết quả chăm sóc và ghi chú bổ sung của khách sẽ hiện tại đây."
      />
    );
  }

  return (
    <ul className="flex flex-col" style={{ gap: "var(--space-sm)" }}>
      {logs.map((log) => (
        <li
          key={String(log.id)}
          className="rounded-md"
          style={{
            border: "1px solid var(--color-border)",
            padding: "var(--space-md)",
            fontSize: "var(--text-caption)",
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Badge label={getOutcomeLabel(log.outcome_code)} tone={getOutcomeTone(log.outcome_code)} />
            <span className="ncg-num" style={{ color: "var(--color-text-muted)" }}>
              {formatIsoDateVn(log.contacted_at)}
            </span>
          </div>
          <p className="mt-1" style={{ color: "var(--color-text-muted)" }}>
            Người gọi: <strong style={{ color: "var(--color-text)" }}>{log.actor_name ?? "—"}</strong>
            {log.taste_reason ? ` · Lý do: ${log.taste_reason}` : ""}
            {log.next_follow_up_date
              ? ` · Hẹn lại: ${formatReminderDate(log.next_follow_up_date)}`
              : ""}
          </p>
          {log.note && (
            <p className="mt-1" style={{ color: "var(--color-text)" }}>
              Ghi chú: {log.note}
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}

function SheetEmpty({ title, description }: { title: string; description: string }) {
  return (
    <div
      className="ncg-empty rounded-md"
      style={{
        border: "1px solid var(--color-border)",
        padding: "var(--space-lg)",
      }}
    >
      <p className="font-medium" style={{ color: "var(--color-text)" }}>
        {title}
      </p>
      <p style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)", marginTop: 4 }}>
        {description}
      </p>
    </div>
  );
}

export default CustomerCareHistoryList;
