"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import { searchCustomers, type CustomerSuggestion } from "@/api/customers";
import type { OrderDetail } from "@/api/orders";
import type { ProductOption } from "@/api/products";
import { useOrderForm } from "@/hooks/use-order-form";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { MoneyText } from "@/components/ui/MoneyText";
import { StateView } from "@/components/ui/StateView";

const DEFAULT_SHIPPING_FEE_VND = 20000;

interface LineDraft {
  product_id: string;
  product_combo_id: string;
  paid_quantity: number;
}

export interface OrderFormProps {
  mode: "create" | "edit";
  initialOrder?: OrderDetail | null;
  initialPosMode?: boolean;
  initialCustomerPhone?: string;
}

function defaultScheduleInputValue(iso?: string): string {
  const target = iso ? new Date(iso) : new Date(Date.now() + 2 * 60 * 60 * 1000);
  if (Number.isNaN(target.getTime())) return "";
  const local = new Date(target.getTime() - target.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}

/**
 * Form dùng chung Tạo đơn / Sửa đơn (`SCR-06`) kèm chế độ "Bán tại quầy (POS nhanh)".
 * - SĐT luôn đặt trước họ tên (`inputMode="tel"`), gõ >= 3 ký tự gợi ý khách từ `GET /api/customers`.
 * - Hiện rõ từng dòng số hũ trả tiền, hũ tặng combo, hũ tặng tích điểm (đơn thứ 5), tổng hũ giao.
 */
export function OrderForm({
  mode,
  initialPosMode = false,
  initialOrder = null,
  initialCustomerPhone = "",
}: OrderFormProps) {
  const router = useRouter();
  const {
    me,
    products,
    initLoading,
    initError,
    reloadReferenceData,
    suggestions,
    searchingCustomer,
    lookupCustomers,
    clearSuggestions,
    submitting,
    submitError,
    submitCreate,
    submitCounterSale,
    submitUpdate,
  } = useOrderForm();

  const [isPosMode, setIsPosMode] = useState(false);
  const [isWalkIn, setIsWalkIn] = useState(false);
  const [branchId, setBranchId] = useState<string>(
    initialOrder ? String(initialOrder.branch_id) : "",
  );
  const [customerPhone, setCustomerPhone] = useState(
    initialOrder?.customer_phone_snapshot ?? initialCustomerPhone,
  );
  const [customerName, setCustomerName] = useState(
    initialOrder?.customer_name_snapshot ?? "",
  );
  const [selectedStampCount, setSelectedStampCount] = useState<number>(0);
  const [selectedCustomerNote, setSelectedCustomerNote] = useState<string | null>(null);
  const [deliveryMethod, setDeliveryMethod] = useState<"INTERNAL_BIKE" | "SELF_PICKUP">(
    initialOrder?.delivery_method ?? "INTERNAL_BIKE",
  );
  const [deliveryAddress, setDeliveryAddress] = useState(
    initialOrder?.delivery_address_snapshot ?? "",
  );
  const [deliveryScheduledAt, setDeliveryScheduledAt] = useState(
    defaultScheduleInputValue(initialOrder?.delivery_scheduled_at),
  );
  const [allowWaitNextBatch, setAllowWaitNextBatch] = useState(
    initialOrder?.status === "WAITING_NEXT_BATCH",
  );
  const [note, setNote] = useState(initialOrder?.note ?? "");
  const [paymentMethod, setPaymentMethod] = useState<"CASH" | "BANK_TRANSFER">("CASH");
  const [amountPaidVnd, setAmountPaidVnd] = useState<string>("");

  const [lines, setLines] = useState<LineDraft[]>(() => {
    if (initialOrder && initialOrder.items.length > 0) {
      return initialOrder.items.map((item) => ({
        product_id: String(item.product_id),
        product_combo_id: item.product_combo_id ? String(item.product_combo_id) : "",
        paid_quantity: item.paid_quantity,
      }));
    }
    return [{ product_id: "", product_combo_id: "", paid_quantity: 1 }];
  });

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Tự chọn chi nhánh đầu tiên nếu user chưa chọn.
  useEffect(() => {
    if (!branchId && me && me.allowed_branches.length > 0) {
      const activeBranch =
        me.allowed_branches.find((b) => b.status === "ACTIVE") ??
        me.allowed_branches[0];
      setBranchId(String(activeBranch.id));
    }
  }, [branchId, me]);

  // Tự chọn sản phẩm đầu tiên khi danh sách sản phẩm vừa tải xong.
  useEffect(() => {
    if (products.length > 0) {
      setLines((prev) =>
        prev.map((line) =>
          line.product_id ? line : { ...line, product_id: String(products[0].id) },
        ),
      );
    }
  }, [products]);

  // Kiểm tra người dùng hiện tại có được phép bật POS nhanh tại chi nhánh đang chọn không.
  const canUsePosOnSelectedBranch = useMemo(() => {
    if (!me || !branchId) return false;
    const hasAdmin = me.roles.some(
      (r) => r.role_code === "ADMIN" && r.scope_type === "GLOBAL",
    );
    if (hasAdmin) return true;
    const hasSale = me.roles.some(
      (r) =>
        r.role_code === "SALE_CSKH" &&
        (r.scope_type === "GLOBAL" || String(r.branch_id) === branchId),
    );
    const hasOps = me.roles.some(
      (r) =>
        r.role_code === "BRANCH_OPS" &&
        (r.scope_type === "GLOBAL" || String(r.branch_id) === branchId),
    );
    return hasSale && hasOps;
  }, [me, branchId]);

  // Tự bật chế độ POS khi mở từ menu "Bán tại quầy (POS)" (/don-hang/tao?mode=pos)
  // — chỉ bật khi tài khoản thực sự có quyền POS tại chi nhánh đang chọn.
  useEffect(() => {
    if (mode === "create" && initialPosMode && canUsePosOnSelectedBranch) {
      setIsPosMode(true);
    }
  }, [mode, initialPosMode, canUsePosOnSelectedBranch]);

  const productMap = useMemo(() => {
    const map = new Map<string, ProductOption>();
    for (const p of products) map.set(String(p.id), p);
    return map;
  }, [products]);

  // Xem trước ước tính tiền hàng + tách rõ số hũ (số chốt cuối luôn do API tính).
  const preview = useMemo(() => {
    let paidCups = 0;
    let bonusCups = 0;
    let eligiblePaidCups = 0;
    let subtotalVnd = 0;

    for (const line of lines) {
      const product = productMap.get(line.product_id);
      if (!product) continue;
      const qty = Math.max(0, Number(line.paid_quantity) || 0);
      const combo = line.product_combo_id
        ? product.combos.find((c) => String(c.id) === line.product_combo_id)
        : undefined;
      if (combo) {
        const linePaid = qty * combo.paid_quantity;
        paidCups += linePaid;
        bonusCups += qty * combo.bonus_quantity;
        subtotalVnd += qty * combo.combo_price_vnd;
        if (product.is_loyalty_eligible) eligiblePaidCups += linePaid;
      } else {
        paidCups += qty;
        subtotalVnd += qty * product.unit_sale_price_vnd;
        if (product.is_loyalty_eligible) eligiblePaidCups += qty;
      }
    }

    const loyaltyRedeem = selectedStampCount >= 4 && eligiblePaidCups >= 5;
    const loyaltyBonusCups = loyaltyRedeem ? 2 : 0;
    const effectiveDelivery = isPosMode ? "SELF_PICKUP" : deliveryMethod;
    const shippingEstimateVnd =
      effectiveDelivery === "SELF_PICKUP"
        ? 0
        : initialOrder?.is_first_order_freeship
          ? 0
          : DEFAULT_SHIPPING_FEE_VND;

    return {
      paidCups,
      bonusCups,
      loyaltyBonusCups,
      totalCups: paidCups + bonusCups + loyaltyBonusCups,
      loyaltyRedeem,
      subtotalVnd,
      shippingEstimateVnd,
      totalEstimateVnd: subtotalVnd + shippingEstimateVnd,
    };
  }, [
    lines,
    productMap,
    selectedStampCount,
    isPosMode,
    deliveryMethod,
    initialOrder,
  ]);

  useEffect(() => {
    if (isPosMode && preview.totalEstimateVnd > 0) {
      setAmountPaidVnd(String(preview.totalEstimateVnd));
    }
  }, [isPosMode, preview.totalEstimateVnd]);

  function handleSelectSuggestion(customer: CustomerSuggestion) {
    setCustomerPhone(customer.phone);
    setCustomerName(customer.full_name);
    if (customer.default_address && !deliveryAddress) {
      setDeliveryAddress(customer.default_address);
    }
    setSelectedStampCount(customer.loyalty_stamp_count);
    setSelectedCustomerNote(customer.note ?? null);
    clearSuggestions();
  }

  // TC-107 (UC-26): mở từ `/don-hang/tao?phone=...` thì tự điền sẵn thông tin khách.
  // Chỉ đánh dấu đã điền SAU khi tìm thấy khách: ở chế độ dev React chạy effect 2 lần,
  // nếu đánh dấu trước thì lần chạy thứ hai bị chặn và tên khách không bao giờ được điền.
  const prefilledRef = useRef(false);
  useEffect(() => {
    if (mode !== "create" || prefilledRef.current) return;
    const phone = initialCustomerPhone.trim();
    if (phone.length < 10) return;
    let active = true;
    void searchCustomers(phone)
      .then((res) => {
        if (!active || prefilledRef.current) return;
        const match = (res.data ?? []).find((row) => row.phone === phone);
        if (!match) return;
        prefilledRef.current = true;
        setCustomerName(match.full_name);
        setSelectedStampCount(match.loyalty_stamp_count);
        setSelectedCustomerNote(match.note ?? null);
        if (match.default_address) {
          setDeliveryAddress((prev) => prev || match.default_address || "");
        }
        clearSuggestions();
      })
      .catch(() => {
        // Bỏ qua: người dùng vẫn có thể tự nhập tay.
      });
    return () => {
      active = false;
    };
  }, [mode, initialCustomerPhone, clearSuggestions]);

  function handleAddLine() {
    const firstId = products[0] ? String(products[0].id) : "";
    setLines((prev) => [
      ...prev,
      { product_id: firstId, product_combo_id: "", paid_quantity: 1 },
    ]);
  }

  function handleRemoveLine(index: number) {
    setLines((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== index) : prev));
  }

  function handleChangeLine(index: number, patch: Partial<LineDraft>) {
    setLines((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, ...patch } : item)),
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors: Record<string, string> = {};

    if (!branchId) nextErrors.branch_id = "Vui lòng chọn chi nhánh.";
    if (!(isPosMode && isWalkIn)) {
      if (customerPhone.trim().length === 0) {
        nextErrors.customer_phone = "Vui lòng nhập số điện thoại khách hàng.";
      }
      if (customerName.trim().length === 0) {
        nextErrors.customer_name = "Vui lòng nhập tên khách hàng.";
      }
    }
    if (!isPosMode && deliveryMethod === "INTERNAL_BIKE" && deliveryAddress.trim().length === 0) {
      nextErrors.delivery_address = "Đơn giao tận nơi cần có địa chỉ giao hàng.";
    }
    if (lines.some((l) => !l.product_id || Number(l.paid_quantity) <= 0)) {
      nextErrors.items = "Mỗi dòng sản phẩm cần chọn mặt hàng và số lượng lớn hơn 0.";
    }

    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const itemPayload = lines.map((line) => ({
      product_id: Number(line.product_id),
      product_combo_id: line.product_combo_id ? Number(line.product_combo_id) : null,
      paid_quantity: Number(line.paid_quantity),
    }));

    if (mode === "edit" && initialOrder) {
      const updated = await submitUpdate(initialOrder.id, {
        customer_name: customerName.trim(),
        delivery_method: deliveryMethod,
        delivery_address:
          deliveryMethod === "INTERNAL_BIKE" ? deliveryAddress.trim() : null,
        delivery_scheduled_at: new Date(deliveryScheduledAt).toISOString(),
        allow_wait_next_batch: allowWaitNextBatch,
        note: note.trim() || null,
        items: itemPayload,
      });
      if (updated) {
        router.push(`/don-hang/${updated.id}`);
      }
      return;
    }

    if (isPosMode && canUsePosOnSelectedBranch) {
      const createdPos = await submitCounterSale({
        branch_id: Number(branchId),
        is_walk_in: isWalkIn,
        customer_phone: isWalkIn ? null : customerPhone.trim(),
        customer_name: isWalkIn ? customerName.trim() || "Khách vãng lai" : customerName.trim(),
        payment_method: paymentMethod,
        amount_paid_vnd: Number(amountPaidVnd) || preview.totalEstimateVnd,
        note: note.trim() || null,
        items: itemPayload,
      });
      if (createdPos) {
        router.push(`/don-hang/${createdPos.id}`);
      }
      return;
    }

    const created = await submitCreate({
      branch_id: Number(branchId),
      customer_phone: customerPhone.trim(),
      customer_name: customerName.trim(),
      delivery_method: deliveryMethod,
      delivery_address:
        deliveryMethod === "INTERNAL_BIKE" ? deliveryAddress.trim() : null,
      delivery_scheduled_at: new Date(deliveryScheduledAt).toISOString(),
      allow_wait_next_batch: allowWaitNextBatch,
      note: note.trim() || null,
      items: itemPayload,
    });
    if (created) {
      router.push(`/don-hang/${created.id}`);
    }
  }

  return (
    <StateView
      isLoading={initLoading}
      error={initError}
      isEmpty={!initLoading && !initError && products.length === 0}
      onRetry={reloadReferenceData}
      emptyTitle="Chưa có sản phẩm đang bán"
      emptyDescription="Cần có ít nhất một sản phẩm trạng thái Đang bán để tạo đơn."
    >
      <form
        onSubmit={handleSubmit}
        noValidate
        className="flex flex-col"
        style={{ gap: "var(--space-xl)" }}
      >
        {mode === "create" && canUsePosOnSelectedBranch && (
          <section
            className="ncg-card flex flex-wrap items-center justify-between"
            style={{ padding: "var(--space-lg)", gap: "var(--space-md)" }}
          >
            <div>
              <p className="font-semibold" style={{ color: "var(--color-text)" }}>
                Chế độ Bán tại quầy (POS nhanh)
              </p>
              <p
                style={{
                  color: "var(--color-text-muted)",
                  fontSize: "var(--text-caption)",
                }}
              >
                Tạo đơn tự đến lấy, trừ kho FEFO và chốt thu tiền ngay trong 1 lần bấm.
              </p>
            </div>
            <Button
              type="button"
              variant={isPosMode ? "primary" : "secondary"}
              onClick={() => setIsPosMode((prev) => !prev)}
            >
              {isPosMode ? "Đang bật POS nhanh (tắt)" : "Bật bán tại quầy (POS nhanh)"}
            </Button>
          </section>
        )}

        <section
          className="ncg-card flex flex-col"
          style={{ padding: "var(--space-xl)", gap: "var(--space-lg)" }}
        >
          <h2
            className="font-semibold"
            style={{ color: "var(--color-text)", fontSize: "var(--text-heading-sm)" }}
          >
            1. Thông tin khách hàng &amp; Chi nhánh
          </h2>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="flex flex-col" style={{ gap: "var(--space-sm)" }}>
              <label htmlFor="order-branch" className="font-medium">
                Chi nhánh phục vụ *
              </label>
              <select
                id="order-branch"
                disabled={mode === "edit" || submitting}
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                className="ncg-touch-target w-full px-3"
                style={{
                  borderRadius: "var(--radius-control)",
                  border: "1px solid var(--color-border)",
                  backgroundColor: "var(--color-bg)",
                  fontSize: "16px",
                }}
              >
                {(me?.allowed_branches ?? []).map((b) => (
                  <option key={String(b.id)} value={String(b.id)}>
                    {b.name} ({b.code}) {b.status !== "ACTIVE" ? "— Chưa mở" : ""}
                  </option>
                ))}
              </select>
              {fieldErrors.branch_id && (
                <p style={{ color: "var(--color-error)", fontSize: "var(--text-caption)" }}>
                  {fieldErrors.branch_id}
                </p>
              )}
            </div>

            {!isPosMode ? (
              <div className="flex flex-col" style={{ gap: "var(--space-sm)" }}>
                <label htmlFor="order-delivery-method" className="font-medium">
                  Phương thức giao *
                </label>
                <select
                  id="order-delivery-method"
                  value={deliveryMethod}
                  disabled={submitting}
                  onChange={(e) =>
                    setDeliveryMethod(e.target.value as "INTERNAL_BIKE" | "SELF_PICKUP")
                  }
                  className="ncg-touch-target w-full px-3"
                  style={{
                    borderRadius: "var(--radius-control)",
                    border: "1px solid var(--color-border)",
                    backgroundColor: "var(--color-bg)",
                    fontSize: "16px",
                  }}
                >
                  <option value="INTERNAL_BIKE">Giao tận nơi (Shipper nội bộ)</option>
                  <option value="SELF_PICKUP">Khách tự đến quầy lấy</option>
                </select>
              </div>
            ) : (
              <div className="flex items-end pb-2">
                <label className="ncg-touch-target flex cursor-pointer items-center gap-2 font-medium">
                  <input
                    type="checkbox"
                    checked={isWalkIn}
                    onChange={(e) => setIsWalkIn(e.target.checked)}
                    className="h-5 w-5"
                  />
                  <span>Khách vãng lai (không lấy SĐT)</span>
                </label>
              </div>
            )}
          </div>

          {!(isPosMode && isWalkIn) && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="flex flex-col" style={{ gap: "var(--space-sm)" }}>
                <Input
                  id="order-customer-phone"
                  label="Số điện thoại khách"
                  requiredMark
                  type="tel"
                  inputMode="tel"
                  disabled={mode === "edit" || submitting}
                  placeholder="Ví dụ: 0903111222"
                  value={customerPhone}
                  error={fieldErrors.customer_phone}
                  onChange={(e) => {
                    setCustomerPhone(e.target.value);
                    setSelectedStampCount(0);
                    if (mode === "create") {
                      lookupCustomers(e.target.value);
                    }
                  }}
                />

                {searchingCustomer && (
                  <p
                    style={{
                      color: "var(--color-text-muted)",
                      fontSize: "var(--text-caption)",
                    }}
                  >
                    Đang tìm khách quen...
                  </p>
                )}

                {suggestions.length > 0 && (
                  <ul
                    aria-label="Gợi ý khách hàng"
                    className="flex flex-col"
                    style={{
                      border: "1px solid var(--color-border)",
                      borderRadius: "var(--radius-control)",
                      backgroundColor: "var(--color-bg)",
                    }}
                  >
                    {suggestions.map((c) => (
                      <li
                        key={String(c.id)}
                        style={{ borderBottom: "1px solid var(--color-border)" }}
                      >
                        <button
                          type="button"
                          onClick={() => handleSelectSuggestion(c)}
                          className="ncg-touch-target flex w-full items-center justify-between px-3 py-2 text-left"
                        >
                          <div>
                            <p className="font-medium">
                              {c.full_name} · {c.phone}
                            </p>
                            {c.default_address && (
                              <p
                                style={{
                                  color: "var(--color-text-muted)",
                                  fontSize: "var(--text-caption)",
                                }}
                              >
                                {c.default_address}
                              </p>
                            )}
                          </div>
                          <Badge
                            label={`Thẻ ${c.loyalty_stamp_count}/5`}
                            tone={c.loyalty_stamp_count >= 4 ? "success" : "primary"}
                          />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="flex flex-col" style={{ gap: "var(--space-sm)" }}>
                <Input
                  id="order-customer-name"
                  label="Tên khách hàng"
                  requiredMark
                  disabled={submitting}
                  placeholder="Ví dụ: Chị Thảo"
                  value={customerName}
                  error={fieldErrors.customer_name}
                  onChange={(e) => setCustomerName(e.target.value)}
                  rightElement={
                    <Badge
                      label={`Tích điểm ${selectedStampCount}/5`}
                      tone={selectedStampCount >= 4 ? "success" : "neutral"}
                    />
                  }
                />
                {selectedCustomerNote && (
                  <p
                    data-testid="customer-profile-note"
                    style={{
                      color: "var(--color-text-muted)",
                      fontSize: "var(--text-caption)",
                    }}
                  >
                    Ghi chú hồ sơ khách: {selectedCustomerNote}
                  </p>
                )}
              </div>
            </div>
          )}

          {!(isPosMode && isWalkIn) && /^0\d{9}$/.test(customerPhone.trim()) && (
            <div
              className="flex flex-col gap-2 p-4"
              style={{
                backgroundColor: "#faf7f2",
                border: "1px solid var(--color-border)",
                borderRadius: "var(--radius-control)",
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold" style={{ color: "var(--color-text)" }}>
                  Thẻ tích điểm (dùng chung toàn hệ thống · không hết hạn)
                </p>
                <Badge
                  label={`${selectedStampCount}/5 lần tích`}
                  tone={selectedStampCount >= 4 ? "success" : "primary"}
                />
              </div>
              {preview.loyaltyRedeem ? (
                <Alert
                  variant="success"
                  message="ĐƠN THỨ 5 · TỰ ĐỘNG: Đã gắn tặng 2 hũ Sữa chua nếp cẩm (0 đ) từ thẻ tích điểm."
                />
              ) : (
                <p
                  style={{
                    color: "var(--color-text-muted)",
                    fontSize: "var(--text-caption)",
                  }}
                >
                  ĐƠN THỨ 5 · TỰ ĐỘNG: Khách đang {selectedStampCount}/5 lần — cần đủ 4/5 lần và đơn từ 5 hũ đủ điều kiện trở lên để tự động tặng 2 hũ.
                </p>
              )}
            </div>
          )}

          {!isPosMode && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {deliveryMethod === "INTERNAL_BIKE" && (
                <Input
                  id="order-delivery-address"
                  label="Địa chỉ giao hàng"
                  requiredMark
                  placeholder="Số nhà, tên đường, phường, quận..."
                  value={deliveryAddress}
                  disabled={submitting}
                  error={fieldErrors.delivery_address}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                />
              )}

              <Input
                id="order-scheduled-at"
                label="Thời gian hẹn giao / lấy"
                requiredMark
                type="datetime-local"
                value={deliveryScheduledAt}
                disabled={submitting}
                onChange={(e) => setDeliveryScheduledAt(e.target.value)}
              />
            </div>
          )}
        </section>

        <section
          className="ncg-card flex flex-col"
          style={{ padding: "var(--space-xl)", gap: "var(--space-lg)" }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2
              className="font-semibold"
              style={{ color: "var(--color-text)", fontSize: "var(--text-heading-sm)" }}
            >
              2. Sản phẩm & số lượng hũ
            </h2>
            <Button type="button" variant="secondary" onClick={handleAddLine}>
              + Thêm dòng hàng
            </Button>
          </div>

          {lines.map((line, index) => {
            const product = productMap.get(line.product_id);
            const combos = product?.combos ?? [];
            const selectedCombo = line.product_combo_id
              ? combos.find((c) => String(c.id) === line.product_combo_id)
              : undefined;
            const qty = Math.max(0, Number(line.paid_quantity) || 0);
            const lineExportCups = selectedCombo
              ? qty * (selectedCombo.paid_quantity + selectedCombo.bonus_quantity)
              : qty;
            return (
              <div
                key={index}
                className="grid grid-cols-1 gap-3 p-3 md:grid-cols-12"
                style={{
                  border: "1px solid var(--color-border)",
                  borderRadius: "var(--radius-control)",
                }}
              >
                <div className="md:col-span-5">
                  <label htmlFor={`line-product-${index}`} className="mb-1 block font-medium">
                    Sản phẩm
                  </label>
                  <select
                    id={`line-product-${index}`}
                    value={line.product_id}
                    disabled={submitting}
                    onChange={(e) =>
                      handleChangeLine(index, {
                        product_id: e.target.value,
                        product_combo_id: "",
                      })
                    }
                    className="ncg-touch-target w-full px-3"
                    style={{
                      borderRadius: "var(--radius-control)",
                      border: "1px solid var(--color-border)",
                      fontSize: "16px",
                    }}
                  >
                    {products.map((p) => (
                      <option key={String(p.id)} value={String(p.id)}>
                        {p.name} ({p.unit_sale_price_vnd.toLocaleString("vi-VN")} đ/hũ)
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-4">
                  <label htmlFor={`line-combo-${index}`} className="mb-1 block font-medium">
                    Hình thức mua
                  </label>
                  <select
                    id={`line-combo-${index}`}
                    value={line.product_combo_id}
                    disabled={submitting}
                    onChange={(e) =>
                      handleChangeLine(index, { product_combo_id: e.target.value })
                    }
                    className="ncg-touch-target w-full px-3"
                    style={{
                      borderRadius: "var(--radius-control)",
                      border: "1px solid var(--color-border)",
                      fontSize: "16px",
                    }}
                  >
                    <option value="">Mua lẻ theo hũ</option>
                    {combos.map((c) => (
                      <option key={String(c.id)} value={String(c.id)}>
                        {c.name} ({c.paid_quantity} trả + {c.bonus_quantity} tặng ={" "}
                        {c.combo_price_vnd.toLocaleString("vi-VN")} đ)
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-2">
                  <Input
                    id={`line-qty-${index}`}
                    label={line.product_combo_id ? "Số combo" : "Số hũ"}
                    type="number"
                    min={1}
                    value={String(line.paid_quantity)}
                    disabled={submitting}
                    onChange={(e) =>
                      handleChangeLine(index, {
                        paid_quantity: Number(e.target.value) || 0,
                      })
                    }
                  />
                </div>

                <div className="flex items-center justify-between gap-2 md:col-span-1">
                  <span
                    className="ncg-num text-sm font-medium whitespace-nowrap"
                    style={{ color: "var(--color-text-muted)" }}
                  >
                    → {lineExportCups} hũ
                  </span>
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={lines.length <= 1 || submitting}
                    onClick={() => handleRemoveLine(index)}
                  >
                    Xóa
                  </Button>
                </div>
              </div>
            );
          })}

          {fieldErrors.items && (
            <p style={{ color: "var(--color-error)", fontSize: "var(--text-caption)" }}>
              {fieldErrors.items}
            </p>
          )}
        </section>

        <section
          className="ncg-card flex flex-col"
          style={{ padding: "var(--space-xl)", gap: "var(--space-lg)" }}
        >
          <h2
            className="font-semibold"
            style={{ color: "var(--color-text)", fontSize: "var(--text-heading-sm)" }}
          >
            3. Đối chiếu tồn kho &amp; Tổng kết đơn hàng
          </h2>

          {isPosMode && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="flex flex-col" style={{ gap: "var(--space-sm)" }}>
                <label htmlFor="pos-payment-method" className="font-medium">
                  Phương thức thu tiền tại quầy *
                </label>
                <select
                  id="pos-payment-method"
                  value={paymentMethod}
                  disabled={submitting}
                  onChange={(e) =>
                    setPaymentMethod(e.target.value as "CASH" | "BANK_TRANSFER")
                  }
                  className="ncg-touch-target w-full px-3"
                  style={{
                    borderRadius: "var(--radius-control)",
                    border: "1px solid var(--color-border)",
                    fontSize: "16px",
                  }}
                >
                  <option value="CASH">Tiền mặt tại quầy</option>
                  <option value="BANK_TRANSFER">Chuyển khoản ngân hàng</option>
                </select>
              </div>

              <Input
                id="pos-amount-paid"
                label="Số tiền thực thu (VND)"
                requiredMark
                type="number"
                min={1}
                value={amountPaidVnd}
                disabled={submitting}
                onChange={(e) => setAmountPaidVnd(e.target.value)}
              />
            </div>
          )}

          <div
            className="flex flex-col gap-2 p-4"
            style={{
              backgroundColor: "#faf7f2",
              border: "1px solid var(--color-border)",
              borderRadius: "var(--radius-control)",
            }}
          >
            <p className="ncg-num text-sm">
              Hũ tính tiền: <strong>{preview.paidCups}</strong> · Tặng combo (0 đ):{" "}
              <strong>{preview.bonusCups}</strong> · Tặng tích điểm (0 đ):{" "}
              <strong>{preview.loyaltyBonusCups}</strong> ·{" "}
              <strong>Tổng hũ thực xuất: {preview.totalCups} hũ</strong>
            </p>
            <p className="text-base">
              <strong>
                Tổng tiền hàng: <MoneyText amountVnd={preview.subtotalVnd} />
              </strong>{" "}
              + Phí ship thu khách:{" "}
              <strong>
                <MoneyText amountVnd={preview.shippingEstimateVnd} />
              </strong>{" "}
              ={" "}
              <strong style={{ color: "var(--color-primary)" }}>
                <MoneyText amountVnd={preview.totalEstimateVnd} />
              </strong>
            </p>
          </div>

          <Input
            id="order-note"
            label="Ghi chú đơn hàng"
            placeholder="Ví dụ: Giao trước 15h, ít đá..."
            value={note}
            disabled={submitting}
            onChange={(e) => setNote(e.target.value)}
          />

          {!isPosMode && (
            <div
              className="p-3"
              style={{
                backgroundColor: "#fef3c7",
                border: "1px solid #fcd34d",
                borderRadius: "var(--radius-control)",
                color: "#78350f",
              }}
            >
              <label className="ncg-touch-target flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={allowWaitNextBatch}
                  onChange={(e) => setAllowWaitNextBatch(e.target.checked)}
                  className="h-5 w-5"
                />
                <span className="font-medium">
                  Hẹn giao ngày sau (nếu tồn khả dụng hiện tại chưa đủ, giữ đơn ở trạng thái Hẹn mẻ sau)
                </span>
              </label>
            </div>
          )}

          {submitError && (
            <Alert
              variant="error"
              code={submitError.code ?? null}
              message={submitError.message}
            />
          )}

          <div className="flex flex-wrap justify-end" style={{ gap: "var(--space-md)" }}>
            <Button
              type="button"
              variant="secondary"
              disabled={submitting}
              onClick={() => router.back()}
            >
              Quay lại
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={submitting}
              loadingText="Đang lưu đơn..."
            >
              {mode === "edit"
                ? "Lưu thay đổi đơn"
                : isPosMode
                  ? "Chốt đơn & thu tiền tại quầy"
                  : "Tạo đơn hàng"}
            </Button>
          </div>
        </section>
      </form>
    </StateView>
  );
}

export default OrderForm;
