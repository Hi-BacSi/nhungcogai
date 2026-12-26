"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";

import { getMe, type MeResponse } from "../../../api/auth";
import {
  Badge,
  OrderStatusBadge,
  PaymentStatusBadge,
} from "../../../components/ui/Badge";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { MoneyText } from "../../../components/ui/MoneyText";
import { Pagination } from "../../../components/ui/Pagination";
import { StateView } from "../../../components/ui/StateView";
import { useOrders } from "../../../hooks/use-orders";
import { formatIsoDateVn } from "../../../lib/date-vn";

const LOCKED_STATUSES = new Set(["COMPLETED", "CANCELLED", "DELIVERING"]);

function formatDateYmd(date: Date): string {
  const vn = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  return vn.toISOString().slice(0, 10);
}

function formatDateTimeVn(iso: string): string {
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

const STATUS_CHIPS = [
  { value: "", label: "Tất cả" },
  { value: "WAITING_PREP", label: "Chờ soạn" },
  { value: "WAITING_NEXT_BATCH", label: "Chờ mẻ mới" },
  { value: "PREPARING", label: "Đang soạn" },
  { value: "READY_FOR_DELIVERY", label: "Sẵn sàng giao" },
  { value: "DELIVERING", label: "Đang giao" },
  { value: "COMPLETED", label: "Hoàn tất" },
  { value: "DELIVERY_FAILED", label: "Giao thất bại" },
  { value: "CANCELLED", label: "Đã hủy" },
];

/**
 * SCR-05: Danh sách Đơn hàng (`/don-hang`, UC-09).
 * - Khớp bố cục wireframe: chip lọc trạng thái, thanh tìm kiếm, bảng đủ 8 cột.
 * - Đủ 4 UI states qua `StateView` (`loading`, `error`, `empty`, `data`).
 * - Phân trang đọc trực tiếp từ `meta` API (`page`, `limit`, `total`, `total_pages`).
 */
export default function OrdersListPage() {
  const router = useRouter();
  const [me, setMe] = useState<MeResponse | null>(null);

  const todayYmd = formatDateYmd(new Date());
  const weekAgoYmd = formatDateYmd(new Date(Date.now() - 7 * 86400000));

  const [draftQ, setDraftQ] = useState("");
  const [draftFrom, setDraftFrom] = useState(weekAgoYmd);
  const [draftTo, setDraftTo] = useState(todayYmd);
  const [draftBranchId, setDraftBranchId] = useState("");
  const isSingleBranch = (me?.allowed_branches?.length ?? 0) === 1;
  const lockedBranchId = isSingleBranch ? String(me?.allowed_branches[0]?.id ?? "") : "";

  const [appliedFilters, setAppliedFilters] = useState({
    q: "",
    from: weekAgoYmd,
    to: todayYmd,
    status: "",
    branch_id: "",
    page: 1,
    limit: 20,
  });

  useEffect(() => {
    let active = true;
    getMe()
      .then((res) => {
        if (active) setMe(res);
      })
      .catch(() => {
        // 401 đã được client.ts chuyển về /login.
      });
    return () => {
      active = false;
    };
  }, []);

  const { data, meta, isLoading, error, refetch } = useOrders({
    q: appliedFilters.q || null,
    from: appliedFilters.from || null,
    to: appliedFilters.to || null,
    status: appliedFilters.status || null,
    branch_id: appliedFilters.branch_id || null,
    page: appliedFilters.page,
    limit: appliedFilters.limit,
  });

  function handleSelectStatusChip(statusValue: string) {
    setAppliedFilters((prev) => ({
      ...prev,
      status: statusValue,
      page: 1,
    }));
  }

  function handleApplyFilter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAppliedFilters((prev) => ({
      ...prev,
      q: draftQ.trim(),
      from: draftFrom,
      to: draftTo,
      branch_id: isSingleBranch ? lockedBranchId : draftBranchId,
      page: 1,
    }));
  }

  function handleResetFilter() {
    setDraftQ("");
    setDraftFrom(weekAgoYmd);
    setDraftTo(todayYmd);
    setDraftBranchId(isSingleBranch ? lockedBranchId : "");
    setAppliedFilters({
      q: "",
      from: weekAgoYmd,
      to: todayYmd,
      status: "",
      branch_id: isSingleBranch ? lockedBranchId : "",
      page: 1,
      limit: 20,
    });
  }

  const canCreateOrder = Boolean(
    me?.roles.some((r) => r.role_code === "ADMIN" || r.role_code === "SALE_CSKH"),
  );
  const isAdmin = Boolean(me?.roles.some((r) => r.role_code === "ADMIN"));
  const canRouteNextBatch = Boolean(
    me?.roles.some((r) => r.role_code === "ADMIN" || r.role_code === "BRANCH_OPS"),
  );

  return (
    <div className="flex flex-col" style={{ gap: "var(--space-xl)" }}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1
            className="font-semibold"
            style={{
              color: "var(--color-text)",
              fontSize: "var(--text-heading-page)",
            }}
          >
            Danh sách Đơn hàng
          </h1>
          <p
            style={{
              color: "var(--color-text-muted)",
              fontSize: "var(--text-body)",
            }}
          >
            Theo dõi đơn giao tận nơi, đơn hẹn mẻ sau và đơn bán tại quầy theo chi nhánh.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isAdmin && (
            <Button
              variant="secondary"
              onClick={() => router.push("/don-hang/lich-su/tao")}
            >
              + Nhập đơn lịch sử
            </Button>
          )}
          {canCreateOrder && (
            <Button
              variant="primary"
              onClick={() => router.push("/don-hang/tao")}
            >
              + Tạo đơn mới
            </Button>
          )}
        </div>
      </div>

      <section
        className="ncg-card flex flex-col"
        style={{ padding: "var(--space-xl)", gap: "var(--space-lg)" }}
      >
        {/* Hàng chip lọc trạng thái bấm trực tiếp */}
        <div
          className="flex flex-wrap items-center"
          style={{ gap: "var(--space-sm)" }}
          role="group"
          aria-label="Lọc nhanh theo trạng thái đơn"
        >
          {STATUS_CHIPS.map((chip) => {
            const active = appliedFilters.status === chip.value;
            return (
              <button
                key={chip.value || "ALL"}
                type="button"
                onClick={() => handleSelectStatusChip(chip.value)}
                className="rounded-full px-3 py-1 text-xs font-medium transition-colors"
                style={{
                  border: active
                    ? "1px solid var(--color-primary)"
                    : "1px solid var(--color-border)",
                  backgroundColor: active ? "var(--color-primary)" : "var(--color-bg)",
                  color: active ? "var(--color-bg)" : "var(--color-text)",
                }}
              >
                {chip.label}
              </button>
            );
          })}
        </div>

        {/* Thanh tìm kiếm + khoảng ngày + chi nhánh */}
        <form
          onSubmit={handleApplyFilter}
          className="grid grid-cols-1 items-end gap-3 md:grid-cols-12"
        >
          <div className="md:col-span-4">
            <Input
              id="filter-q"
              label="Tìm mã đơn, tên khách hoặc SĐT"
              placeholder="Ví dụ: ORD-SG hoặc 0903"
              value={draftQ}
              onChange={(e) => setDraftQ(e.target.value)}
            />
          </div>

          <div className="md:col-span-2">
            <Input
              id="filter-from"
              label="Từ ngày"
              type="date"
              value={draftFrom}
              onChange={(e) => setDraftFrom(e.target.value)}
            />
          </div>

          <div className="md:col-span-2">
            <Input
              id="filter-to"
              label="Đến ngày"
              type="date"
              value={draftTo}
              onChange={(e) => setDraftTo(e.target.value)}
            />
          </div>

          <div className="flex flex-col md:col-span-2" style={{ gap: "var(--space-sm)" }}>
            <label htmlFor="filter-branch" className="font-medium">
              Chi nhánh
            </label>
            <select
              id="filter-branch"
              value={isSingleBranch ? lockedBranchId : draftBranchId}
              disabled={isSingleBranch}
              onChange={(e) => setDraftBranchId(e.target.value)}
              className="ncg-touch-target w-full px-3"
              style={{
                borderRadius: "var(--radius-control)",
                border: "1px solid var(--color-border)",
                backgroundColor: "var(--color-bg)",
                fontSize: "16px",
              }}
            >
              {!isSingleBranch && <option value="">Tất cả chi nhánh</option>}
              {(me?.allowed_branches ?? []).map((b) => (
                <option key={String(b.id)} value={String(b.id)}>
                  {b.name} ({b.code})
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap gap-2 md:col-span-2 md:justify-end">
            <Button type="submit" variant="primary">
              Lọc
            </Button>
            <Button type="button" variant="secondary" onClick={handleResetFilter}>
              Đặt lại 7 ngày qua
            </Button>
          </div>
        </form>

        <StateView
          isLoading={isLoading}
          error={error}
          isEmpty={!isLoading && !error && data.length === 0}
          onRetry={refetch}
          emptyTitle="Chưa có đơn hàng nào trong khoảng thời gian đã chọn"
          emptyDescription="Thử nới rộng khoảng ngày hoặc bấm Tạo đơn mới nếu cần lên đơn ngay."
          emptyActionLabel={canCreateOrder ? "Tạo đơn hàng đầu tiên" : undefined}
          onEmptyAction={canCreateOrder ? () => router.push("/don-hang/tao") : undefined}
        >
          <div className="overflow-x-auto">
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
                  <th className="py-3 pr-4">Mã đơn</th>
                  <th className="py-3 pr-4">Khách &amp; SĐT</th>
                  <th className="py-3 pr-4">CN / Phương thức</th>
                  <th className="py-3 pr-4">Sản phẩm &amp; SL</th>
                  <th className="py-3 pr-4">Tổng thu</th>
                  <th className="py-3 pr-4">Người soạn</th>
                  <th className="py-3 pr-4">Trạng thái</th>
                  <th className="py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {data.map((order) => {
                  const canEditOrder =
                    canCreateOrder && !LOCKED_STATUSES.has(String(order.status));
                  return (
                    <tr
                      key={String(order.id)}
                      style={{ borderBottom: "1px solid var(--color-border)" }}
                    >
                      <td className="py-3 pr-4 align-top font-semibold">
                        <Link
                          href={`/don-hang/${order.id}`}
                          style={{ color: "var(--color-primary)" }}
                        >
                          {order.order_code}
                        </Link>
                        <p
                          style={{
                            color: "var(--color-text-muted)",
                            fontSize: "var(--text-caption)",
                          }}
                        >
                          {order.is_historical
                            ? `Ngày mua: ${formatIsoDateVn(order.paid_at ?? order.delivery_scheduled_at ?? order.created_at)}`
                            : formatDateTimeVn(order.created_at)}
                        </p>
                      </td>

                      <td className="py-3 pr-4 align-top">
                        <p className="font-medium">{order.customer_name_snapshot}</p>
                        <p
                          className="ncg-num"
                          style={{
                            color: "var(--color-text-muted)",
                            fontSize: "var(--text-caption)",
                          }}
                        >
                          {order.customer_phone_snapshot ?? "Khách vãng lai"}
                        </p>
                        {order.is_first_order_freeship && (
                          <div className="mt-1">
                            <Badge label="Freeship đơn đầu" tone="success" />
                          </div>
                        )}
                        {order.is_historical && (
                          <div className="mt-1">
                            <Badge label="Đơn lịch sử" tone="neutral" />
                          </div>
                        )}
                      </td>

                      <td className="py-3 pr-4 align-top">
                        <p className="font-medium">{order.branch_code}</p>
                        <p
                          style={{
                            color: "var(--color-text-muted)",
                            fontSize: "var(--text-caption)",
                          }}
                        >
                          {order.delivery_method === "SELF_PICKUP"
                            ? "Khách tự ghé lấy"
                            : "Giao xe máy"}
                        </p>
                      </td>

                      <td className="py-3 pr-4 align-top">
                        <p>{order.items_summary || "—"}</p>
                        <p
                          className="ncg-num font-semibold"
                          style={{
                            color: "var(--color-text-muted)",
                            fontSize: "var(--text-caption)",
                          }}
                        >
                          Thực xuất: {order.total_quantity ?? 0} hũ
                        </p>
                      </td>

                      <td className="py-3 pr-4 align-top">
                        <p className="font-semibold">
                          <MoneyText amountVnd={order.total_payable_vnd} />
                        </p>
                        <div className="mt-1">
                          <PaymentStatusBadge status={order.payment_status} />
                        </div>
                      </td>

                      <td className="py-3 pr-4 align-top">
                        {order.picker_name ? (
                          <Badge label={order.picker_name} tone="primary" />
                        ) : (
                          <span
                            style={{
                              color: "var(--color-text-muted)",
                              fontSize: "var(--text-caption)",
                            }}
                          >
                            Chưa nhận
                          </span>
                        )}
                      </td>

                      <td className="py-3 pr-4 align-top">
                        <OrderStatusBadge status={order.status} />
                      </td>

                      <td className="py-3 text-right align-top">
                        <div className="flex flex-nowrap justify-end gap-1.5">
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => router.push(`/don-hang/${order.id}`)}
                          >
                            Xem
                          </Button>
                          {canEditOrder && (
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              onClick={() => router.push(`/don-hang/${order.id}/sua`)}
                            >
                              Sửa
                            </Button>
                          )}
                          {canRouteNextBatch && order.status === "WAITING_NEXT_BATCH" && (
                            <Button
                              type="button"
                              variant="primary"
                              size="sm"
                              onClick={() => router.push("/me-nau")}
                            >
                              Nấu bù
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <Pagination
            meta={meta}
            disabled={isLoading}
            onPageChange={(nextPage) =>
              setAppliedFilters((prev) => ({ ...prev, page: nextPage }))
            }
          />
        </StateView>
      </section>
    </div>
  );
}
