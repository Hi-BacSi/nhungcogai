import type { SourceChannel } from "@/api/customers";
import { formatIsoDateVn } from "@/lib/date-vn";

export const SOURCE_CHANNEL_OPTIONS: Array<{ value: SourceChannel; label: string }> = [
  { value: "ZALO", label: "Zalo" },
  { value: "FACEBOOK", label: "Facebook / Fanpage" },
  { value: "TIKTOK", label: "TikTok" },
  { value: "REFERRAL", label: "Người quen / Bạn founder" },
  { value: "WALK_IN", label: "Mua tại quầy" },
  { value: "OTHER", label: "Nguồn khác" },
];

export const SOURCE_CHANNEL_LABELS: Record<string, string> = Object.fromEntries(
  SOURCE_CHANNEL_OPTIONS.map((item) => [item.value, item.label]),
);

export const PRESET_CUSTOMER_TAGS: string[] = [
  "Khách VIP",
  "Khách quen",
  "Bạn founder",
  "Khách sỉ / Đặt tiệc",
  "Thích ít ngọt",
  "Giao giờ hành chính",
  "Giao cuối tuần",
  "Khách văn phòng",
];

export const MAX_CUSTOMER_TAGS = 5;
export const MAX_CUSTOMER_NOTE_LENGTH = 500;

export const INACTIVE_DAYS_OPTIONS = [
  { value: "", label: "Tất cả thời gian" },
  { value: "14", label: "Lâu hơn 14 ngày" },
  { value: "30", label: "Lâu hơn 30 ngày" },
  { value: "60", label: "Lâu hơn 60 ngày" },
];

export const CARE_STATUS_OPTIONS = [
  { value: "", label: "Tất cả trạng thái" },
  { value: "ACTIVE", label: "Đang chăm sóc" },
  { value: "PAUSED", label: "Tạm dừng nhắc" },
];

export function formatVndText(amount: number | null | undefined): string {
  const value = Number(amount ?? 0);
  return `${value.toLocaleString("vi-VN")} đ`;
}

export function formatCustomerDate(iso: string | null | undefined): string {
  if (!iso) return "Chưa có";
  return formatIsoDateVn(iso);
}

export function getCareStatusLabel(status: string): string {
  return status === "PAUSED" ? "Tạm dừng nhắc" : "Đang chăm sóc";
}

export function getSourceChannelLabel(code: string | null | undefined): string {
  if (!code) return "Chưa rõ";
  return SOURCE_CHANNEL_LABELS[code] ?? code;
}

export function getDeliveryMethodLabel(method: string | null | undefined): string {
  if (method === "INTERNAL_BIKE") return "Giao xe máy";
  if (method === "SELF_PICKUP") return "Khách ghé lấy";
  return "Chưa có";
}

export function getLoyaltyEventLabel(eventType: string): string {
  const map: Record<string, string> = {
    EARN: "Cộng 1 lần tích",
    REDEEM: "Đổi 5 lần tích tặng 2 hũ",
    EARN_REVERT: "Thu hồi lần tích",
    REDEEM_REVERT: "Hoàn 5 lần tích",
    OPENING_BALANCE: "Khởi tạo số lần tích",
  };
  return map[eventType] ?? eventType;
}
