"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import type { MeResponse } from "@/api/auth";
import {
  allocateFefo,
  claimPrep,
  restockOrder,
  type DeliveryMethod,
} from "@/api/deliveries";
import type { OrderDetail } from "@/api/orders";
import { PrepDeliveryForm } from "@/components/features/orders/PrepDeliveryForm";
import { PrepFefoPreview } from "@/components/features/orders/PrepFefoPreview";
import { PrepPaymentAction } from "@/components/features/orders/PrepPaymentAction";
import { PrepStatusHistory } from "@/components/features/orders/PrepStatusHistory";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { toUiErrorState, type UiActionError } from "@/lib/api-error";
import { DELIVERY_METHODS, ROLES } from "@/lib/constants";

export interface OrderPrepSectionProps {
  data: OrderDetail;
  me: MeResponse | null;
  onChanged: () => void;
}

function hasRole(me: MeResponse | null, code: string): boolean {
  return Boolean(me?.roles.some((r) => r.role_code === code));
}

function hasBranchRole(
  me: MeResponse | null,
  code: string,
  branchId: number | string,
): boolean {
  return Boolean(
    me?.roles.some(
      (r) =>
        r.role_code === code &&
        (r.scope_type === "GLOBAL" ||
          (r.branch_id != null && String(r.branch_id) === String(branchId))),
    ),
  );
}

/** Kiểm tra đơn `DELIVERY_FAILED` đã có dòng hoàn tủ `RETURN_RESTOCK` hay chưa. */
function hasRestocked(data: OrderDetail): boolean {
  return data.allocations.some((a) => a.allocation_type === "RETURN_RESTOCK");
}

/**
 * Khối B của `SCR-07` (lõi `UC-14`): nhận soạn chống trùng, xem đề xuất FEFO,
 * chọn phương thức giao + Shipper, xác nhận xuất kho FEFO và nhập hoàn tủ.
 */
export function OrderPrepSection({ data, me, onChanged }: OrderPrepSectionProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<UiActionError | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>(
    data.delivery_method,
  );
  const [shipperId, setShipperId] = useState<string>("");

  useEffect(() => {
    setDeliveryMethod(data.delivery_method);
  }, [data.delivery_method]);

  useEffect(() => {
    const availableShippers = data.available_shippers ?? [];
    if (!shipperId) return;
    const stillAvailable = availableShippers.some((s) => String(s.id) === shipperId);
    if (!stillAvailable) {
      setShipperId("");
    }
  }, [data.available_shippers, shipperId]);

  const canPrep =
    hasRole(me, ROLES.ADMIN) || hasBranchRole(me, ROLES.BRANCH_OPS, data.branch_id);
  const canViewDelivery = canPrep || hasRole(me, ROLES.SHIPPER);
  const isAdmin = hasRole(me, ROLES.ADMIN);
  const pickerName = data.picker_name ?? null;
  const isSelfPicker =
    data.assigned_picker_user_id != null &&
    String(data.assigned_picker_user_id) === String(me?.user.id);
  const fefoPreview = data.fefo_preview;
  const shippers = data.available_shippers ?? [];
  const showDeliveryLink =
    canViewDelivery &&
    ["READY_FOR_DELIVERY", "DELIVERING", "DELIVERY_FAILED"].includes(data.status);

  async function runAction(
    fn: () => Promise<string | null>,
  ): Promise<void> {
    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      const message = await fn();
      if (message) setNotice(message);
      onChanged();
    } catch (err) {
      setError(toUiErrorState(err));
    } finally {
      setLoading(false);
    }
  }

  function handleClaimPrep() {
    void runAction(async () => {
      await claimPrep(data.id);
      return "Đã nhận soạn đơn. Vui lòng kiểm hàng và xác nhận xuất FEFO.";
    });
  }

  function handleAllocate() {
    void runAction(async () => {
      const res = await allocateFefo(data.id, {
        delivery_method: deliveryMethod,
        ...(deliveryMethod === DELIVERY_METHODS.INTERNAL_BIKE && shipperId
          ? { assigned_shipper_user_id: Number(shipperId) }
          : {}),
      });
      if (res.warning?.message) return res.warning.message;
      return `Đã xuất FEFO ${res.allocations.reduce((s, a) => s + a.quantity, 0)} hũ. Đơn sẵn sàng giao.`;
    });
  }

  function handleRestock() {
    void runAction(async () => {
      const res = await restockOrder(data.id, { note: null });
      return `Đã nhập hoàn lại tủ ${res.restocked_quantity} hũ.`;
    });
  }

  const isFailedNotRestocked =
    data.status === "DELIVERY_FAILED" &&
    data.allocations.some((a) => a.allocation_type === "OUTBOUND") &&
    !hasRestocked(data);

  return (
    <section
      className="ncg-card flex flex-col"
      style={{ padding: "var(--space-xl)", gap: "var(--space-lg)" }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold" style={{ fontSize: "var(--text-heading-sm)" }}>
          Khối B: Soạn đơn &amp; Lịch sử trạng thái
        </h2>
        {pickerName ? (
          <Badge label={`Đang soạn: ${pickerName}`} tone="primary" />
        ) : (
          <Badge label="Chưa có người nhận soạn" tone="neutral" />
        )}
      </div>

      {notice && <Alert variant="success" message={notice} />}
      {error && (
        <Alert
          variant="error"
          code={error.code}
          message={error.message}
          extra={
            error.code === "BIZ-005" ? (
              <Button size="sm" variant="secondary" onClick={onChanged}>
                Tải lại số tồn
              </Button>
            ) : null
          }
        />
      )}

      {data.status === "WAITING_PREP" && canPrep && (
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="primary"
            loading={loading}
            loadingText="Đang nhận soạn..."
            onClick={handleClaimPrep}
          >
            Nhận soạn đơn
          </Button>
          <p
            style={{
              color: "var(--color-text-muted)",
              fontSize: "var(--text-caption)",
            }}
          >
            Bấm để giữ đơn chống 2 người soạn trùng.
          </p>
        </div>
      )}

      {data.status === "WAITING_NEXT_BATCH" && (
        <Alert
          variant="info"
          message="Đơn đang chờ mẻ nấu mới. Sau khi nấu bù xong, quay lại nhận soạn đơn."
        />
      )}

      {data.status === "PREPARING" && (
        <div className="flex flex-col" style={{ gap: "var(--space-md)" }}>
          {pickerName && !isSelfPicker && !isAdmin && (
            <p style={{ color: "var(--color-text-muted)" }}>
              Đang được <strong>{pickerName}</strong> soạn — không thể nhận trùng.
            </p>
          )}

          {fefoPreview && <PrepFefoPreview fefoPreview={fefoPreview} />}

          {canPrep && (
            <PrepDeliveryForm
              deliveryMethod={deliveryMethod}
              shipperId={shipperId}
              shippers={shippers}
              loading={loading}
              fefoInsufficient={Boolean(fefoPreview && !fefoPreview.sufficient)}
              assignedPickerUserId={data.assigned_picker_user_id ?? null}
              isSelfPicker={isSelfPicker}
              isAdmin={isAdmin}
              onDeliveryMethodChange={setDeliveryMethod}
              onShipperChange={setShipperId}
              onAllocate={handleAllocate}
            />
          )}
        </div>
      )}

      {data.status === "READY_FOR_DELIVERY" &&
        data.delivery_method === DELIVERY_METHODS.SELF_PICKUP &&
        data.payment_status === "UNPAID" && (
          <PrepPaymentAction
            orderId={data.id}
            orderCode={data.order_code}
            customerName={data.customer_name_snapshot}
            totalPayableVnd={data.total_payable_vnd}
            canPrep={canPrep}
            outerLoading={loading}
            onSuccess={(msg) => {
              setError(null);
              setNotice(msg);
              onChanged();
            }}
          />
        )}

      {isFailedNotRestocked && canPrep && (
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="primary"
            loading={loading}
            loadingText="Đang nhập hoàn tủ..."
            onClick={handleRestock}
          >
            Nhập hoàn lại tủ
          </Button>
          <p
            style={{
              color: "var(--color-text-muted)",
              fontSize: "var(--text-caption)",
            }}
          >
            Kiểm tra hàng còn hạn trước khi nhập lại tủ. Lô quá hạn sẽ bị chặn để chuyển
            hao hụt ở UC-07.
          </p>
        </div>
      )}

      {data.status === "DELIVERY_FAILED" && hasRestocked(data) && (
        <Alert
          variant="success"
          message="Đơn giao thất bại đã được xác nhận nhập hoàn lại tủ."
        />
      )}

      {showDeliveryLink && (
        <div>
          <Link
            href="/giao-hang"
            className="font-medium underline"
            style={{ color: "var(--color-primary)" }}
          >
            Mở màn hình Giao &amp; Thu tiền →
          </Link>
        </div>
      )}

      <PrepStatusHistory histories={data.status_histories} />
    </section>
  );
}

export default OrderPrepSection;
