/**
 * lib/constants.ts — Hằng số nghiệp vụ & hiển thị dùng chung cho frontend.
 */

export const ROLES = {
  ADMIN: "ADMIN",
  SALE_CSKH: "SALE_CSKH",
  BRANCH_OPS: "BRANCH_OPS",
  ACCOUNTANT: "ACCOUNTANT",
  SHIPPER: "SHIPPER",
} as const;

export type RoleCode = (typeof ROLES)[keyof typeof ROLES];

export const DELIVERY_METHODS = {
  INTERNAL_BIKE: "INTERNAL_BIKE",
  SELF_PICKUP: "SELF_PICKUP",
} as const;

export type DeliveryMethodCode = (typeof DELIVERY_METHODS)[keyof typeof DELIVERY_METHODS];

export const BRANCH_STATUS = {
  NOT_OPENED: "NOT_OPENED",
  ACTIVE: "ACTIVE",
  PAUSED: "PAUSED",
} as const;

/** Bộ màu cảnh báo E4/Báo cáo Lãi lỗ dùng chung giữa các khối UI. */
export const WARNING_COLORS = {
  bg: "#fef3c7",
  border: "#fcd34d",
  text: "#92400e",
} as const;

export type PnlMoneyKey =
  | "actual_revenue_vnd"
  | "subscription_revenue_vnd"
  | "cogs_vnd"
  | "wastage_cost_vnd"
  | "operating_cost_vnd"
  | "marketing_cost_vnd"
  | "net_profit_vnd";

export interface PnlMetricRow {
  key: PnlMoneyKey;
  label: string;
  highlight?: boolean;
}

/** Khớp thứ tự & nhãn cấu phần lãi lỗ với `CSV_METRIC_ROWS` phía backend (`report.service.js`). */
export const PNL_METRIC_ROWS: PnlMetricRow[] = [
  { key: "actual_revenue_vnd", label: "Doanh thu thực thu" },
  { key: "subscription_revenue_vnd", label: "Doanh thu gói tháng (Bản sau)" },
  { key: "cogs_vnd", label: "Giá vốn & nguyên liệu (gồm hộp tặng)" },
  { key: "wastage_cost_vnd", label: "Chi phí hao hụt" },
  { key: "operating_cost_vnd", label: "Chi phí vận hành" },
  { key: "marketing_cost_vnd", label: "Chi phí marketing" },
  { key: "net_profit_vnd", label: "Lợi nhuận ròng", highlight: true },
];
