"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { getMe, type MeResponse } from "@/api/auth";
import { Badge, OrderStatusBadge, PaymentStatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { StateView } from "@/components/ui/StateView";
import { OrderAllocationHistory } from "@/components/features/orders/OrderAllocationHistory";
import { OrderInfoSection } from "@/components/features/orders/OrderInfoSection";
import { OrderPrepSection } from "@/components/features/orders/OrderPrepSection";
import { formatDateTimeVn } from "@/components/features/orders/order-utils";
import { useOrderDetail } from "@/hooks/use-order-detail";

const LOCKED_STATUSES = new Set(["COMPLETED", "CANCELLED", "DELIVERING"]);

/**
 * SCR-07: Chi tiết đơn hàng (`/don-hang/[id]`, UC-09 + UC-14).
 * Ghép 3 khối tách riêng: Khối A thông tin đơn, Khối B soạn & xuất FEFO, Khối C lịch sử lô.
 * Giữ nguyên 4 UI states qua `StateView` và các nút thao tác UC-09.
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

  return (
    <div className="flex flex-col" style={{ gap: "var(--space-xl)" }}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1
              className="font-semibold"
              style={{ color: "var(--color-text)", fontSize: "var(--text-heading-page)" }}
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
                {hasLoyaltyBonus && <Badge label="Đổi thẻ: +2 hũ" tone="primary" />}
                {data.is_historical && <Badge label="Đơn lịch sử" tone="neutral" />}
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
        isLoading={isLoading && !data}
        error={error}
        isEmpty={!isLoading && !error && !data}
        onRetry={refetch}
        emptyTitle="Không tìm thấy đơn hàng"
        emptyDescription="Đơn hàng không tồn tại hoặc đã bị xóa."
      >
        {data && (
          <div className="flex flex-col" style={{ gap: "var(--space-xl)" }}>
            <OrderInfoSection data={data} />
            <OrderPrepSection data={data} me={me} onChanged={refetch} />
            <OrderAllocationHistory allocations={data.allocations} status={data.status} />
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
