import type { BadgeTone } from "@/components/ui/Badge";
import type {
  CareLogOutcomeCode,
  CareOutcomeCode,
  CareReminderDueScope,
  CareReminderItem,
  CareReminderStatus,
} from "@/api/care-reminders";
import { addDaysToYmd, formatTodayVnYmd, formatYmdVn } from "@/lib/date-vn";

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

export const CARE_OUTCOME_OPTIONS: Array<{
  value: CareOutcomeCode;
  label: string;
  description: string;
}> = [
  {
    value: "REORDERED",
    label: "Khách đặt mua lại",
    description: "Đóng nhắc việc và mở nút tạo đơn nhanh điền sẵn khách",
  },
  {
    value: "STILL_HAS_STOCK",
    label: "Khách báo vẫn còn hàng",
    description: "Tạo lịch nhắc gọi lại (gợi ý mặc định sau 2 ngày)",
  },
  {
    value: "TASTE_MISMATCH",
    label: "Khách chê không hợp khẩu vị",
    description: "Chuyển khách sang Tạm dừng nhắc để tránh nhắc lại",
  },
  {
    value: "UNREACHABLE",
    label: "Chưa liên lạc được",
    description: "Dời lịch nhắc sang ngày hôm sau",
  },
];

export const CARE_OUTCOME_LABELS: Record<CareLogOutcomeCode, string> = {
  REORDERED: "Khách đặt mua lại",
  STILL_HAS_STOCK: "Khách báo vẫn còn hàng",
  TASTE_MISMATCH: "Khách chê không hợp khẩu vị",
  UNREACHABLE: "Chưa liên lạc được",
  NOTE_ADDED: "Ghi chú bổ sung",
  CARE_RESUMED: "Bật lại chăm sóc",
};

export const TASTE_REASON_PRESETS = [
  { value: "chua quá", label: "Chua quá" },
  { value: "ngọt quá", label: "Ngọt quá" },
  { value: "__OTHER__", label: "Lý do khác" },
] as const;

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

/** Ngày gợi ý mặc định theo giờ Việt Nam (`+2` ngày cho còn hàng, `+1` ngày cho chưa liên lạc được). */
export function getDefaultFollowUpDateVn(daysOffset: number, now = new Date()): string {
  return addDaysToYmd(formatTodayVnYmd(now), daysOffset);
}

export function getOutcomeLabel(code: string): string {
  return CARE_OUTCOME_LABELS[code as CareLogOutcomeCode] ?? code;
}
