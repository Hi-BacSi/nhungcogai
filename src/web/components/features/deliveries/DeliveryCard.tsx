"use client";

import Link from "next/link";

import type { MeResponse } from "@/api/auth";
import type { DeliveryCard as DeliveryCardData } from "@/api/deliveries";
import { formatDateTimeVn } from "@/components/features/orders/order-utils";
import { Badge, OrderStatusBadge, PaymentStatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { MoneyText } from "@/components/ui/MoneyText";
import { DELIVERY_METHODS, ROLES } from "@/lib/constants";

export interface DeliveryCardProps {
  card: DeliveryCardData;
  me: MeResponse | null;
  actionLoading?: boolean;
  onStartDelivery: (card: DeliveryCardData) => void;
  onOpenFailDialog: (card: DeliveryCardData) => void;
  onOpenPayDialog: (card: DeliveryCardData) => void;
}

/** Xác định người dùng hiện tại có được phép thao tác giao đơn này không. */
function canOperateDelivery(me: MeResponse | null, card: DeliveryCardData): boolean {
  if (!me) return false;
  if (me.roles.some((r) => r.role_code === ROLES.ADMIN)) return true;
  const isShipper = me.roles.some((r) => r.role_code === ROLES.SHIPPER);
  if (!isShipper) return false;
  return (
    card.assigned_shipper_user_id != null &&
    String(card.assigned_shipper_user_id) === String(me.user.id)
  );
}

/** Xác định người dùng hiện tại có được phép thu tiền đơn này theo UC-16 không. */
function canCollectPayment(me: MeResponse | null, card: DeliveryCardData): boolean {
  if (!me || card.payment_status !== "UNPAID") return false;
  if (card.delivery_method === DELIVERY_METHODS.INTERNAL_BIKE) {
    return card.status === "DELIVERING" && canOperateDelivery(me, card);
  }
  if (card.delivery_method === DELIVERY_METHODS.SELF_PICKUP) {
    if (card.status !== "READY_FOR_DELIVERY") return false;
    if (me.roles.some((r) => r.role_code === ROLES.ADMIN)) return true;
    return me.roles.some(
      (r) =>
        r.role_code === ROLES.BRANCH_OPS &&
        String(r.branch_id) === String(card.branch_id),
    );
  }
  return false;
}

/**
 * Thẻ đơn giao mobile-first cho `SCR-08` (`/giao-hang`).
 * Hiển thị đủ thông tin giao & thu tiền + các nút thao tác theo trạng thái & quyền.
 */
export function DeliveryCard({
  card,
  me,
  actionLoading = false,
  onStartDelivery,
  onOpenFailDialog,
  onOpenPayDialog,
}: DeliveryCardProps) {
  const canOperate = canOperateDelivery(me, card);
  const canStart =
    canOperate &&
    card.status === "READY_FOR_DELIVERY" &&
    card.delivery_method === DELIVERY_METHODS.INTERNAL_BIKE &&
    card.assigned_shipper_user_id != null;
  const canFail = canOperate && card.status === "DELIVERING";
  const canPay = canCollectPayment(me, card);

  const customerName = card.customer_name ?? card.customer_name_snapshot;
  const address = card.delivery_address ?? card.delivery_address_snapshot;
  const totalVnd = card.total_amount_vnd ?? card.total_payable_vnd;
  const paidQty = card.paid_quantity ?? card.total_quantity ?? 0;
  const bonusQty = (card.bonus_quantity ?? 0) + (card.loyalty_bonus_quantity ?? 0);

  return (
    <article
      data-testid={`delivery-card-${card.order_code}`}
      className="ncg-card flex flex-col"
      style={{ padding: "var(--space-lg)", gap: "var(--space-md)" }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-semibold" style={{ fontSize: "var(--text-heading-sm)" }}>
            #{card.order_code}
          </h2>
          <OrderStatusBadge status={card.status} />
          <PaymentStatusBadge status={card.payment_status} />
          {card.is_first_order_freeship && (
            <Badge label="Freeship đơn đầu" tone="success" />
          )}
        </div>
        <span style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}>
          Hẹn {formatDateTimeVn(card.delivery_scheduled_at)}
        </span>
      </div>

      <div className="flex flex-col" style={{ gap: "4px" }}>
        <p>
          <span style={{ color: "var(--color-text-muted)" }}>Khách: </span>
          <span className="font-medium">{customerName}</span>
          {" · "}
          <span className="ncg-num">{card.customer_phone_snapshot ?? "Khách vãng lai"}</span>
        </p>
        <p>
          <span style={{ color: "var(--color-text-muted)" }}>Địa chỉ: </span>
          <span>{address ?? "Khách tự ghé lấy tại quầy"}</span>
        </p>
        <p>
          <span style={{ color: "var(--color-text-muted)" }}>Phương thức: </span>
          <span>
            {card.delivery_method === DELIVERY_METHODS.SELF_PICKUP
              ? "Khách tự ghé lấy"
              : "Giao xe máy"}
          </span>
          {" · "}
          <span style={{ color: "var(--color-text-muted)" }}>Shipper: </span>
          <span>{card.shipper_name ?? "Chưa phân công"}</span>
        </p>
        <p>
          <span style={{ color: "var(--color-text-muted)" }}>Sản phẩm: </span>
          <span>{card.items_summary || "—"}</span>
          {" · "}
          <span className="ncg-num">
            {paidQty} hũ trả tiền{bonusQty > 0 ? ` + ${bonusQty} tặng` : ""}
          </span>
        </p>
        <p className="font-semibold" style={{ color: "var(--color-primary)" }}>
          <span>Cần thu: </span>
          <MoneyText amountVnd={totalVnd} />
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {canStart && (
          <Button
            variant="primary"
            size="sm"
            loading={actionLoading}
            loadingText="Đang bắt đầu..."
            onClick={() => onStartDelivery(card)}
          >
            Bắt đầu giao
          </Button>
        )}
        <Link
          href={`/don-hang/${card.id}`}
          className="ncg-touch-target inline-flex items-center justify-center px-3 text-sm font-medium"
          style={{
            borderRadius: "6px",
            border: "1px solid var(--color-border)",
            color: "var(--color-text)",
            backgroundColor: "var(--color-bg)",
          }}
        >
          Xem chi tiết
        </Link>
        {canPay && (
          <Button
            variant="primary"
            size="sm"
            loading={actionLoading}
            loadingText="Đang thu tiền..."
            onClick={() => onOpenPayDialog(card)}
          >
            Xác nhận thu tiền &amp; Hoàn tất
          </Button>
        )}
        {canFail && (
          <Button
            variant="danger"
            size="sm"
            loading={actionLoading}
            loadingText="Đang lưu..."
            onClick={() => onOpenFailDialog(card)}
          >
            Giao thất bại
          </Button>
        )}
      </div>
    </article>
  );
}

export default DeliveryCard;
