"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import type { MeResponse } from "@/api/auth";
import { ApiError } from "@/api/client";
import {
  allocateFefo,
  claimPrep,
  collectPayment,
  restockOrder,
  type CollectPaymentResult,
  type DeliveryMethod,
} from "@/api/deliveries";
import type { OrderDetail } from "@/api/orders";
import { CollectPaymentDialog } from "@/components/features/deliveries/CollectPaymentDialog";
import { Alert } from "@/components/ui/Alert";
import { Badge, getOrderStatusLabel } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";

import { formatDateTimeVn } from "./order-utils";

export interface OrderPrepSectionProps {
  data: OrderDetail;
  me: MeResponse | null;
  onChanged: () => void;
}

interface PrepError {
  code: string | null;
  message: string;
}

function toPrepError(err: unknown): PrepError {
  if (err instanceof ApiError) return { code: err.code, message: err.message };
  return {
    code: "APP-000",
    message: "Máy chủ đang trục trặc, vui lòng thử lại sau một chút.",
  };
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

function formatPaymentSuccessNotice(res: CollectPaymentResult): string {
  const base = "Đã xác nhận thu tiền & Hoàn tất đơn hàng.";
  if (res.loyalty.redeemed) {
    return `${base} Đã tặng 2 hũ · thẻ về 0/5.`;
  }
  if (res.loyalty.stamp_count > 0) {
    return `${base} Thẻ tích điểm hiện tại: ${res.loyalty.stamp_count}/5.`;
  }
  return base;
}

/**
 * Khối B của `SCR-07` (lõi `UC-14`): nhận soạn chống trùng, xem đề xuất FEFO,
 * chọn phương thức giao + Shipper, xác nhận xuất kho FEFO và nhập hoàn tủ.
 */
export function OrderPrepSection({ data, me, onChanged }: OrderPrepSectionProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<PrepError | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>(
    data.delivery_method,
  );
  const [shipperId, setShipperId] = useState<string>("");
  const [payDialogOpen, setPayDialogOpen] = useState(false);
  const [payLoading, setPayLoading] = useState(false);
  const [payError, setPayError] = useState<PrepError | null>(null);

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
    hasRole(me, "ADMIN") || hasBranchRole(me, "BRANCH_OPS", data.branch_id);
  const canViewDelivery = canPrep || hasRole(me, "SHIPPER");
  const isAdmin = hasRole(me, "ADMIN");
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
      setError(toPrepError(err));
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
        ...(deliveryMethod === "INTERNAL_BIKE" && shipperId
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

  async function handleConfirmPayment(payload: {
    payment_method: "CASH" | "BANK_TRANSFER";
    amount_paid_vnd: number;
    note?: string | null;
  }): Promise<void> {
    setPayLoading(true);
    setPayError(null);
    try {
      const res = await collectPayment(data.id, payload);
      setPayDialogOpen(false);
      setError(null);
      setNotice(formatPaymentSuccessNotice(res));
      onChanged();
    } catch (err) {
      setPayError(toPrepError(err));
    } finally {
      setPayLoading(false);
    }
  }

  const isFailedNotRestocked =
    data.status === "DELIVERY_FAILED" &&
    data.allocations.some((a) => a.allocation_type === "OUTBOUND") &&
    !hasRestocked(data);

  return (
    <section className="ncg-card flex flex-col" style={{ padding: "var(--space-xl)", gap: "var(--space-lg)" }}>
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
          <Button variant="primary" loading={loading} loadingText="Đang nhận soạn..." onClick={handleClaimPrep}>
            Nhận soạn đơn
          </Button>
          <p style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}>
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

          {fefoPreview && (
            <div className="overflow-x-auto">
              <p className="mb-2 font-medium">Đề xuất xuất lô FEFO (gồm cả hộp tặng combo &amp; tích điểm)</p>
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr
                    style={{
                      backgroundColor: "#fafaf9",
                      borderBottom: "1px solid var(--color-border)",
                      color: "var(--color-text-muted)",
                      fontSize: "var(--text-caption)",
                    }}
                  >
                    <th className="py-2 pr-3">Mã lô</th>
                    <th className="py-2 pr-3">HSD</th>
                    <th className="py-2 pr-3 text-right">Còn trong tủ</th>
                    <th className="py-2 text-right">Số hũ xuất</th>
                  </tr>
                </thead>
                <tbody>
                  {fefoPreview.items.flatMap((item) =>
                    item.batches.map((batch) => (
                      <tr
                        key={`${item.product_id}-${batch.batch_id}`}
                        style={{ borderBottom: "1px solid var(--color-border)" }}
                      >
                        <td className="py-2 pr-3 font-medium">{batch.batch_code}</td>
                        <td className="py-2 pr-3">{formatDateTimeVn(batch.expires_at)}</td>
                        <td className="ncg-num py-2 pr-3 text-right">{batch.remaining_quantity}</td>
                        <td className="ncg-num py-2 text-right font-semibold">
                          {batch.take_quantity}
                        </td>
                      </tr>
                    )),
                  )}
                </tbody>
              </table>
              {!fefoPreview.sufficient && (
                <div className="mt-3">
                  <Alert
                    variant="error"
                    code="BIZ-004"
                    message="Tồn khả dụng không đủ để xuất đơn này. Vui lòng kiểm tra lại tồn tủ hoặc nấu bù."
                  />
                </div>
              )}
            </div>
          )}

          {canPrep && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="flex flex-col" style={{ gap: "var(--space-sm)" }}>
                <label htmlFor="prep-delivery-method" className="font-medium">
                  Phương thức giao
                </label>
                <select
                  id="prep-delivery-method"
                  value={deliveryMethod}
                  disabled={loading}
                  onChange={(e) => setDeliveryMethod(e.target.value as DeliveryMethod)}
                  className="ncg-touch-target w-full px-3"
                  style={{
                    borderRadius: "var(--radius-control)",
                    border: "1px solid var(--color-border)",
                    backgroundColor: "var(--color-bg)",
                    fontSize: "16px",
                  }}
                >
                  <option value="INTERNAL_BIKE">Nhân viên đi xe máy giao</option>
                  <option value="SELF_PICKUP">Khách tự ghé lấy</option>
                </select>
              </div>

              {deliveryMethod === "INTERNAL_BIKE" && (
                <div className="flex flex-col" style={{ gap: "var(--space-sm)" }}>
                  <label htmlFor="prep-shipper" className="font-medium">
                    Phân công Shipper
                  </label>
                  <select
                    id="prep-shipper"
                    value={shipperId}
                    disabled={loading}
                    onChange={(e) => setShipperId(e.target.value)}
                    className="ncg-touch-target w-full px-3"
                    style={{
                      borderRadius: "var(--radius-control)",
                      border: "1px solid var(--color-border)",
                      backgroundColor: "var(--color-bg)",
                      fontSize: "16px",
                    }}
                  >
                    <option value="">Chọn Shipper (nếu có)</option>
                    {shippers.map((s) => (
                      <option key={String(s.id)} value={String(s.id)}>
                        {s.full_name}
                      </option>
                    ))}
                  </select>
                  {shippers.length === 0 && (
                    <Alert
                      variant="info"
                      code="BIZ-009"
                      message="Chi nhánh chưa có nhân sự Giao hàng. Vẫn có thể xuất kho và gán nhân sự sau tại UC-33."
                    />
                  )}
                </div>
              )}
            </div>
          )}

          {canPrep && (
            <div className="flex flex-wrap items-center gap-3">
              <Button
                variant="primary"
                loading={loading}
                loadingText="Đang xuất FEFO..."
                disabled={Boolean(
                  (fefoPreview && !fefoPreview.sufficient) ||
                    (data.assigned_picker_user_id != null && !isSelfPicker && !isAdmin),
                )}
                onClick={handleAllocate}
              >
                Xác nhận xuất FEFO &amp; Sẵn sàng giao
              </Button>
              {data.assigned_picker_user_id != null && !isSelfPicker && !isAdmin && (
                <p style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}>
                  Chỉ người đã nhận soạn hoặc Admin mới xác nhận được.
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {data.status === "READY_FOR_DELIVERY" &&
        data.delivery_method === "SELF_PICKUP" &&
        data.payment_status === "UNPAID" &&
        canPrep && (
          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant="primary"
              disabled={loading || payLoading}
              onClick={() => {
                setPayError(null);
                setPayDialogOpen(true);
              }}
            >
              Thu tiền tại quầy &amp; Hoàn tất
            </Button>
            <p style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}>
              Khách tự ghé lấy tại quầy — xác nhận thu tiền để hoàn tất đơn và chốt Thẻ tích điểm.
            </p>
          </div>
        )}

      {isFailedNotRestocked && canPrep && (
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="primary" loading={loading} loadingText="Đang nhập hoàn tủ..." onClick={handleRestock}>
            Nhập hoàn lại tủ
          </Button>
          <p style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}>
            Kiểm tra hàng còn hạn trước khi nhập lại tủ. Lô quá hạn sẽ bị chặn để chuyển hao hụt ở UC-07.
          </p>
        </div>
      )}

      {data.status === "DELIVERY_FAILED" && hasRestocked(data) && (
        <Alert variant="success" message="Đơn giao thất bại đã được xác nhận nhập hoàn lại tủ." />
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

      <div>
        <h3 className="mb-2 font-semibold" style={{ fontSize: "var(--text-body)" }}>
          Lịch sử trạng thái
        </h3>
        <ul className="flex flex-col" style={{ gap: "var(--space-md)" }}>
          {data.status_histories.map((h) => (
            <li
              key={String(h.id)}
              style={{
                borderBottom: "1px solid var(--color-border)",
                paddingBottom: "var(--space-sm)",
              }}
            >
              <p className="font-medium">
                {h.from_status ? `${getOrderStatusLabel(h.from_status)} → ` : ""}
                {getOrderStatusLabel(h.to_status)}
              </p>
              <p
                style={{
                  color: "var(--color-text-muted)",
                  fontSize: "var(--text-caption)",
                }}
              >
                {h.changed_by_name ?? "Hệ thống"} · {formatDateTimeVn(h.changed_at)}
                {h.reason ? ` · ${h.reason}` : ""}
              </p>
            </li>
          ))}
        </ul>
      </div>
      <CollectPaymentDialog
        open={payDialogOpen}
        orderCode={data.order_code}
        customerName={data.customer_name_snapshot}
        totalPayableVnd={data.total_payable_vnd}
        loading={payLoading}
        error={payError}
        onCancel={() => {
          if (payLoading) return;
          setPayError(null);
          setPayDialogOpen(false);
        }}
        onConfirm={handleConfirmPayment}
      />
    </section>
  );
}

export default OrderPrepSection;
