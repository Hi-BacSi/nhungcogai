"use client";

export type OrderStatusCode =
  | "WAITING_PREP"
  | "WAITING_NEXT_BATCH"
  | "PREPARING"
  | "READY_FOR_DELIVERY"
  | "DELIVERING"
  | "COMPLETED"
  | "DELIVERY_FAILED"
  | "CANCELLED";

export type PaymentStatusCode = "UNPAID" | "PAID";
export type BadgeTone = "primary" | "success" | "warning" | "danger" | "info" | "neutral";

const ORDER_STATUS_META: Record<
  OrderStatusCode,
  { label: string; tone: BadgeTone }
> = {
  WAITING_PREP: { label: "Chờ soạn", tone: "warning" },
  WAITING_NEXT_BATCH: { label: "Hẹn mẻ sau", tone: "warning" },
  PREPARING: { label: "Đang soạn", tone: "info" },
  READY_FOR_DELIVERY: { label: "Sẵn sàng giao", tone: "info" },
  DELIVERING: { label: "Đang giao", tone: "info" },
  COMPLETED: { label: "Hoàn tất", tone: "success" },
  DELIVERY_FAILED: { label: "Giao thất bại", tone: "danger" },
  CANCELLED: { label: "Đã hủy", tone: "danger" },
};

const PAYMENT_STATUS_META: Record<
  PaymentStatusCode,
  { label: string; tone: BadgeTone }
> = {
  UNPAID: { label: "Chưa thu tiền", tone: "warning" },
  PAID: { label: "Đã thu tiền", tone: "success" },
};

const TONE_STYLE_MAP: Record<
  BadgeTone,
  { color: string; backgroundColor: string; borderColor: string }
> = {
  primary: {
    color: "var(--color-primary)",
    backgroundColor: "#faf7f2",
    borderColor: "#fdba74",
  },
  success: {
    color: "#15803d",
    backgroundColor: "#dcfce7",
    borderColor: "#86efac",
  },
  warning: {
    color: "#b45309",
    backgroundColor: "#fef3c7",
    borderColor: "#fcd34d",
  },
  danger: {
    color: "#b91c1c",
    backgroundColor: "#fee2e2",
    borderColor: "#fca5a5",
  },
  info: {
    color: "#1d4ed8",
    backgroundColor: "#dbeafe",
    borderColor: "#93c5fd",
  },
  neutral: {
    color: "#44403c",
    backgroundColor: "#e7e5e4",
    borderColor: "#d6d3d1",
  },
};

export interface BadgeProps {
  label: string;
  tone?: BadgeTone;
  className?: string;
}

/**
 * Huy hiệu hiển thị trạng thái dạng viên thuốc pastel khớp wireframe.
 */
export function Badge({ label, tone = "neutral", className = "" }: BadgeProps) {
  const toneStyle = TONE_STYLE_MAP[tone];
  return (
    <span
      className={`inline-flex items-center rounded-full font-semibold ${className}`}
      style={{
        color: toneStyle.color,
        backgroundColor: toneStyle.backgroundColor,
        border: `1px solid ${toneStyle.borderColor}`,
        paddingInline: "8px",
        paddingBlock: "2px",
        fontSize: "11px",
        lineHeight: 1.4,
      }}
    >
      {label}
    </span>
  );
}

/** Tra nhãn tiếng Việt của mã trạng thái đơn hàng. */
export function getOrderStatusLabel(status: string): string {
  return ORDER_STATUS_META[status as OrderStatusCode]?.label ?? status;
}

/** Huy hiệu tự tra nhãn tiếng Việt cho trạng thái đơn hàng. */
export function OrderStatusBadge({ status }: { status: string }) {
  const meta =
    ORDER_STATUS_META[status as OrderStatusCode] ?? {
      label: status,
      tone: "neutral" as BadgeTone,
    };
  return <Badge label={meta.label} tone={meta.tone} />;
}

/** Huy hiệu tự tra nhãn tiếng Việt cho trạng thái thanh toán. */
export function PaymentStatusBadge({ status }: { status: string }) {
  const meta =
    PAYMENT_STATUS_META[status as PaymentStatusCode] ?? {
      label: status,
      tone: "neutral" as BadgeTone,
    };
  return <Badge label={meta.label} tone={meta.tone} />;
}

export default Badge;
