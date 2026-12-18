"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { getMe, type MeResponse } from "@/api/auth";
import {
  Badge,
  getOrderStatusLabel,
  OrderStatusBadge,
  PaymentStatusBadge,
} from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { MoneyText } from "@/components/ui/MoneyText";
import { StateView } from "@/components/ui/StateView";
import { useOrderDetail } from "@/hooks/use-order-detail";

const LOCKED_STATUSES = new Set(["COMPLETED", "CANCELLED", "DELIVERING"]);

function formatDateTimeVn(iso?: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}

/**
 * SCR-07: Chi tiết đơn hàng (`/don-hang/[id]`, UC-09).
 * Hiển thị đầy đủ 4 UI states, dòng hàng (tách paid/bonus/loyalty_bonus),
 * lịch sử trạng thái, phân bổ lô FEFO, thanh toán và các nút thao tác nhạy cảm.
 */
export default function OrderDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const orderId = params?.id ?? null;

  const [me, setMe] = useState<MeResponse | null>(null);
  const [freeshipOpen, setFreeshipOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);

  useEffect(() => {
    let active = true;
    getMe()
      .then((res) => {
        if (active) setMe(res);
      })
      .catch(() => {
        // 401 đã được xử lý ở client.ts.
      });
    return () => {
      active = false;
    };
  }, []);

  const {
    data,
    isLoading,
    error,
    refetch,
    actionLoading,
    actionError,
    clearActionError,
    submitOverrideFreeship,
    submitCancelOrder,
  } = useOrderDetail(orderId);

  const isAdmin = Boolean(me?.roles.some((r) => r.role_code === "ADMIN"));
  const canEditRole = Boolean(
    me?.roles.some((r) => r.role_code === "ADMIN" || r.role_code === "SALE_CSKH"),
  );

  const isEditable = Boolean(data && !LOCKED_STATUSES.has(data.status));
  const canShowEdit = Boolean(data && canEditRole && isEditable);
  const canShowFreeship = Boolean(
    data &&
      isAdmin &&
      isEditable &&
      data.delivery_method === "INTERNAL_BIKE" &&
      data.shipping_fee_customer_vnd > 0,
  );
  const canShowCancel = Boolean(
    data &&
      data.status !== "CANCELLED" &&
      data.status !== "DELIVERING" &&
      (data.payment_status === "PAID" ? isAdmin : canEditRole),
  );

  const hasLoyaltyBonus = Boolean(
    data?.items.some((item) => Number(item.loyalty_bonus_quantity) > 0),
  );
  const pickerName = (data as (typeof data & { picker_name?: string | null }) | null)?.picker_name;

  return (
    <div className="flex flex-col" style={{ gap: "var(--space-xl)" }}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1
              className="font-semibold"
              style={{
                color: "var(--color-text)",
                fontSize: "var(--text-heading-page)",
              }}
            >
              {data ? `Đơn hàng #${data.order_code}` : "Chi tiết đơn hàng"}
            </h1>
            {data && (
              <>
                <OrderStatusBadge status={data.status} />
                <PaymentStatusBadge status={data.payment_status} />
                {data.is_first_order_freeship && (
                  <Badge
                    label={
                      data.is_freeship_overridden
                        ? "Miễn phí ship (Admin duyệt)"
                        : "Freeship đơn đầu"
                    }
                    tone="success"
                  />
                )}
                {hasLoyaltyBonus && (
                  <Badge label="Đổi thẻ: +2 hũ" tone="primary" />
                )}
              </>
            )}
          </div>
          {data && (
            <p className="mt-1" style={{ color: "var(--color-text-muted)" }}>
              Chi nhánh {data.branch_code} · Tạo lúc {formatDateTimeVn(data.created_at)}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="secondary" onClick={() => router.push("/don-hang")}>
            ← Danh sách
          </Button>
          {canShowEdit && data && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => router.push(`/don-hang/${data.id}/sua`)}
            >
              Sửa đơn
            </Button>
          )}
          {canShowFreeship && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                clearActionError();
                setFreeshipOpen(true);
              }}
            >
              Duyệt miễn phí ship
            </Button>
          )}
          {canShowCancel && (
            <Button
              size="sm"
              variant="danger"
              onClick={() => {
                clearActionError();
                setCancelOpen(true);
              }}
            >
              Hủy đơn
            </Button>
          )}
        </div>
      </div>

      <StateView
        isLoading={isLoading}
        error={error}
        isEmpty={!isLoading && !error && !data}
        onRetry={refetch}
        emptyTitle="Không tìm thấy đơn hàng"
        emptyDescription="Đơn hàng không tồn tại hoặc đã bị xóa."
      >
        {data && (
          <div className="flex flex-col" style={{ gap: "var(--space-xl)" }}>
            <section
              className="ncg-card flex flex-col"
              style={{ padding: "var(--space-xl)", gap: "var(--space-lg)" }}
            >
              <h2 className="font-semibold" style={{ fontSize: "var(--text-heading-sm)" }}>
                Khối A: Thông tin đơn &amp; Khách hàng
              </h2>
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                <div className="flex flex-col" style={{ gap: "var(--space-sm)" }}>
                  <p>
                    <span style={{ color: "var(--color-text-muted)" }}>Khách hàng: </span>
                    <span className="font-medium">{data.customer_name_snapshot}</span>
                  </p>
                  <p className="ncg-num">
                    <span style={{ color: "var(--color-text-muted)" }}>Số điện thoại: </span>
                    <span>{data.customer_phone_snapshot ?? "Khách vãng lai"}</span>
                  </p>
                  <p>
                    <span style={{ color: "var(--color-text-muted)" }}>Địa chỉ giao: </span>
                    <span>{data.delivery_address_snapshot ?? "Khách tự ghé lấy tại quầy"}</span>
                  </p>
                  <p>
                    <span style={{ color: "var(--color-text-muted)" }}>Phương thức giao: </span>
                    <span>
                      {data.delivery_method === "SELF_PICKUP"
                        ? "Khách tự đến lấy"
                        : "Giao tận nơi (Shipper nội bộ)"}
                    </span>{" "}
                    · Hẹn {formatDateTimeVn(data.delivery_scheduled_at)}
                  </p>
                  {data.note && (
                    <p>
                      <span style={{ color: "var(--color-text-muted)" }}>Ghi chú: </span>
                      <span>{data.note}</span>
                    </p>
                  )}
                  {data.cancel_reason && (
                    <p style={{ color: "var(--color-error)" }}>
                      <span>Lý do hủy: </span>
                      <span>{data.cancel_reason}</span>
                    </p>
                  )}
                </div>

                <div className="flex flex-col" style={{ gap: "var(--space-sm)" }}>
                  <div className="flex justify-between">
                    <span style={{ color: "var(--color-text-muted)" }}>Tiền hàng</span>
                    <MoneyText amountVnd={data.subtotal_vnd} />
                  </div>
                  <div className="flex justify-between">
                    <span style={{ color: "var(--color-text-muted)" }}>Phí ship thu khách</span>
                    <MoneyText amountVnd={data.shipping_fee_customer_vnd} />
                  </div>
                  <div
                    className="flex justify-between pt-2 font-semibold"
                    style={{
                      borderTop: "1px solid var(--color-border)",
                      fontSize: "var(--text-heading-sm)",
                      color: "var(--color-primary)",
                    }}
                  >
                    <span>Tổng cần thu</span>
                    <MoneyText amountVnd={data.total_payable_vnd} />
                  </div>
                  {data.payment && (
                    <p
                      className="pt-2"
                      style={{
                        borderTop: "1px solid var(--color-border)",
                        color: "var(--color-text-muted)",
                        fontSize: "var(--text-caption)",
                      }}
                    >
                      Đã thu:{" "}
                      {data.payment.payment_method === "CASH" ? "Tiền mặt" : "Chuyển khoản"} ·{" "}
                      <MoneyText amountVnd={data.payment.amount_paid_vnd} /> ·{" "}
                      {formatDateTimeVn(data.payment.paid_at)}
                    </p>
                  )}
                </div>
              </div>
              <div className="overflow-x-auto pt-2" style={{ borderTop: "1px solid var(--color-border)" }}>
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
                      <th className="py-2 pr-4">Sản phẩm</th>
                      <th className="py-2 pr-4 text-right">Hũ trả tiền</th>
                      <th className="py-2 pr-4 text-right">Tặng combo</th>
                      <th className="py-2 pr-4 text-right">Tặng tích điểm</th>
                      <th className="py-2 pr-4 text-right">Tổng xuất</th>
                      <th className="py-2 text-right">Thành tiền</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.items.map((item) => (
                      <tr
                        key={String(item.id)}
                        style={{ borderBottom: "1px solid var(--color-border)" }}
                      >
                        <td className="py-3 pr-4 font-medium">
                          {item.product_name_snapshot}
                        </td>
                        <td className="ncg-num py-3 pr-4 text-right">
                          {item.paid_quantity}
                        </td>
                        <td className="ncg-num py-3 pr-4 text-right">
                          {item.bonus_quantity}
                        </td>
                        <td className="ncg-num py-3 pr-4 text-right">
                          {item.loyalty_bonus_quantity}
                        </td>
                        <td className="ncg-num py-3 pr-4 text-right font-semibold">
                          {item.total_quantity}
                        </td>
                        <td className="py-3 text-right font-semibold">
                          <MoneyText amountVnd={item.line_total_vnd} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="ncg-card" style={{ padding: "var(--space-xl)" }}>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h2
                    className="font-semibold"
                    style={{ fontSize: "var(--text-heading-sm)" }}
                  >
                    Khối B: Soạn đơn &amp; Lịch sử trạng thái
                  </h2>
                  {pickerName ? (
                    <Badge label={`Đang soạn: ${pickerName}`} tone="primary" />
                  ) : (
                    <Badge label="Chưa có người nhận soạn" tone="neutral" />
                  )}
                </div>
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
                        {h.changed_by_name ?? "Hệ thống"} ·{" "}
                        {formatDateTimeVn(h.changed_at)}
                        {h.reason ? ` · ${h.reason}` : ""}
                      </p>
                    </li>
                  ))}
                </ul>
            </section>

            <section className="ncg-card overflow-x-auto" style={{ padding: "var(--space-xl)" }}>
                <h2
                  className="mb-3 font-semibold"
                  style={{ fontSize: "var(--text-heading-sm)" }}
                >
                  Khối C: Lịch sử xuất lô FEFO
                </h2>
                {data.allocations.length === 0 ? (
                  <p style={{ color: "var(--color-text-muted)" }}>
                    Chưa xuất kho — Vận hành chi nhánh sẽ nhận soạn và xuất lô FEFO ở đợt UC-14.
                  </p>
                ) : (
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
                        <th className="py-2 pr-3">Loại</th>
                        <th className="py-2 pr-3 text-right">Số hũ</th>
                        <th className="py-2">HSD</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.allocations.map((alloc) => (
                        <tr
                          key={String(alloc.id)}
                          style={{ borderBottom: "1px solid var(--color-border)" }}
                        >
                          <td className="py-2 pr-3 font-medium">{alloc.batch_code}</td>
                          <td className="py-2 pr-3">
                            {alloc.allocation_type === "RETURN_RESTOCK"
                              ? "Hoàn về tủ"
                              : "Xuất tủ"}
                          </td>
                          <td className="ncg-num py-2 pr-3 text-right font-semibold">
                            {alloc.quantity}
                          </td>
                          <td
                            className="py-2"
                            style={{
                              color: "var(--color-text-muted)",
                              fontSize: "var(--text-caption)",
                            }}
                          >
                            {formatDateTimeVn(alloc.expires_at)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </section>
          </div>
        )}
      </StateView>

      <ConfirmDialog
        open={freeshipOpen}
        title="Duyệt miễn phí ship ngoại lệ"
        description="Phí giao hàng khách trả của đơn này sẽ được đưa về 0 đ và ghi nhật ký đối chiếu."
        confirmLabel="Xác nhận miễn phí ship"
        requireReason
        loading={actionLoading}
        error={actionError}
        onCancel={() => setFreeshipOpen(false)}
        onConfirm={async (reason) => {
          const ok = await submitOverrideFreeship(reason);
          if (ok) setFreeshipOpen(false);
        }}
      />

      <ConfirmDialog
        open={cancelOpen}
        title="Xác nhận hủy đơn hàng"
        description={
          data?.payment_status === "PAID"
            ? "Đơn đã thu tiền: chỉ Chủ shop được hủy, hệ thống sẽ hoàn kho FEFO (nếu có), hoàn tem tích điểm và lưu nhật ký đối chiếu."
            : "Đơn chưa thu tiền: nếu đã xuất tủ sẽ tự động hoàn số hũ về đúng lô FEFO."
        }
        confirmLabel="Xác nhận hủy đơn"
        confirmVariant="danger"
        requireReason={data?.payment_status === "PAID"}
        loading={actionLoading}
        error={actionError}
        onCancel={() => setCancelOpen(false)}
        onConfirm={async (reason) => {
          const ok = await submitCancelOrder(reason || null);
          if (ok) setCancelOpen(false);
        }}
      />
    </div>
  );
}
