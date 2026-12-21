import type { BadgeTone } from "@/components/ui/Badge";
import type {
  CareReminderDueScope,
  CareReminderItem,
  CareReminderStatus,
} from "@/api/care-reminders";
import { formatYmdVn } from "@/lib/date-vn";

export interface CareScopeOption {
  value: CareReminderDueScope;
  label: string;
}

export const CARE_SCOPE_OPTIONS: CareScopeOption[] = [
  { value: "today", label: "Cần gọi hôm nay" },
  { value: "overdue", label: "Quá hạn chăm sóc" },
  { value: "upcoming", label: "Sắp tới" },
  { value: "all", label: "Tất cả" },
];

export const CARE_STATUS_LABELS: Record<CareReminderStatus, string> = {
  PENDING: "Chờ gọi",
  COMPLETED: "Đã hoàn thành",
  SUPERSEDED: "Đã thay thế bởi đơn mới",
  CANCELLED: "Đã hủy",
};

export function getCareReminderBadge(item: Pick<CareReminderItem, "status" | "is_overdue">): {
  label: string;
  tone: BadgeTone;
} {
  if (item.status === "PENDING" && item.is_overdue) {
    return { label: "Quá hạn chăm sóc", tone: "danger" };
  }
  switch (item.status) {
    case "PENDING":
      return { label: "Chờ gọi", tone: "warning" };
    case "COMPLETED":
      return { label: "Đã hoàn thành", tone: "success" };
    case "SUPERSEDED":
      return { label: "Đã thay thế bởi đơn mới", tone: "neutral" };
    case "CANCELLED":
      return { label: "Đã hủy", tone: "neutral" };
    default:
      return { label: "Chờ gọi", tone: "neutral" };
  }
}

export function formatReminderDate(ymd: string | null | undefined): string {
  return formatYmdVn(ymd);
}
