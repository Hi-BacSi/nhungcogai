"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent } from "react";

import type { AuthBranchSummary } from "@/api/auth";
import type { CustomerSuggestion } from "@/api/customers";
import type { CreateHistoricalOrderPayload, CreateHistoricalOrderResponse } from "@/api/orders";
import type { ProductOption } from "@/api/products";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { HistoricalOrderCustomerSection } from "@/components/features/orders/HistoricalOrderCustomerSection";
import { HistoricalOrderItemsSection } from "@/components/features/orders/HistoricalOrderItemsSection";
import { formatTodayVnYmd } from "@/lib/date-vn";
import type { MappedApiError } from "@/lib/api-error";
import {
  buildHistoricalPreviewLines,
  summarizeHistoricalPreview,
  validateHistoricalFormBasics,
  type HistoricalDraftItem,
} from "@/lib/historical-order";

export interface HistoricalOrderFormProps {
  activeBranches: AuthBranchSummary[];
  products: ProductOption[];
  suggestions: CustomerSuggestion[];
  searchingCustomer: boolean;
  onLookupCustomer: (keyword: string) => void;
  onClearSuggestions: () => void;
  submitting: boolean;
  submitError: MappedApiError | null;
  onClearSubmitError: () => void;
  onSubmitOrder: (
    payload: CreateHistoricalOrderPayload,
  ) => Promise<
    | { ok: true; order: CreateHistoricalOrderResponse }
    | { ok: false; error: MappedApiError }
  >;
}

const MAX_NOTE_LENGTH = 500;

export function HistoricalOrderForm({
  activeBranches,
  products,
  suggestions,
  searchingCustomer,
  onLookupCustomer,
  onClearSuggestions,
  submitting,
  submitError,
  onClearSubmitError,
  onSubmitOrder,
}: HistoricalOrderFormProps) {
  const router = useRouter();
  const todayYmd = formatTodayVnYmd();
  const yesterdayYmd = useMemo(() => {
    const ms = Date.parse(`${todayYmd}T00:00:00Z`) - 86400000;
    return new Date(ms).toISOString().slice(0, 10);
  }, [todayYmd]);

  const [branchId, setBranchId] = useState(activeBranches[0] ? String(activeBranches[0].id) : "");
  const [paidDate, setPaidDate] = useState(yesterdayYmd);
  const [paymentMethod, setPaymentMethod] = useState<"CASH" | "BANK_TRANSFER">("CASH");
  const [deliveryMethod, setDeliveryMethod] = useState<"SELF_PICKUP" | "INTERNAL_BIKE">("SELF_PICKUP");
  const [isWalkIn, setIsWalkIn] = useState(false);
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [draftItems, setDraftItems] = useState<HistoricalDraftItem[]>([
    { product_id: products[0] ? String(products[0].id) : "", product_combo_id: "", paid_quantity: "1" },
  ]);
  const [applyLoyalty, setApplyLoyalty] = useState(true);
  const [cogsTouched, setCogsTouched] = useState(false);
  const [cogsInput, setCogsInput] = useState("0");
  const [createCareReminder, setCreateCareReminder] = useState(false);
  const [note, setNote] = useState("");
  const [localErrors, setLocalErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!branchId && activeBranches[0]) {
      setBranchId(String(activeBranches[0].id));
    }
  }, [activeBranches, branchId]);

  useEffect(() => {
    if (!draftItems[0]?.product_id && products[0]) {
      setDraftItems((prev) => [{ ...prev[0], product_id: String(products[0].id) }]);
    }
  }, [products, draftItems]);

  const previewLines = buildHistoricalPreviewLines(draftItems, products);
  const summary = summarizeHistoricalPreview(previewLines);

  useEffect(() => {
    if (!cogsTouched) {
      setCogsInput(String(summary.referenceCogsVnd));
    }
  }, [summary.referenceCogsVnd, cogsTouched]);

  function handlePickSuggestion(item: CustomerSuggestion) {
    setCustomerPhone(item.phone);
    setCustomerName(item.full_name);
    setDeliveryAddress(item.default_address ?? "");
    onClearSuggestions();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onClearSubmitError();
    const basics = validateHistoricalFormBasics({
      branchId,
      paidDate,
      todayYmd,
      isWalkIn,
      customerPhone,
      customerName,
      draftItems,
      cogsRaw: cogsInput,
    });
    setLocalErrors(basics);
    if (Object.keys(basics).length > 0) return;

    const payload: CreateHistoricalOrderPayload = {
      branch_id: Number(branchId),
      paid_date: paidDate,
      payment_method: paymentMethod,
      delivery_method: deliveryMethod,
      is_walk_in: deliveryMethod === "SELF_PICKUP" ? isWalkIn : false,
      customer_phone: isWalkIn ? null : customerPhone.trim(),
      customer_name: isWalkIn ? null : customerName.trim(),
      delivery_address: deliveryAddress.trim() || null,
      apply_loyalty: isWalkIn ? false : applyLoyalty,
      historical_cogs_vnd:
        cogsTouched && cogsInput.trim() !== "" ? Number(cogsInput) : undefined,
      create_care_reminder: createCareReminder,
      note: note.trim() || null,
      items: draftItems.map((row) => ({
        product_id: Number(row.product_id),
        product_combo_id: row.product_combo_id ? Number(row.product_combo_id) : null,
        paid_quantity: Number(row.paid_quantity),
      })),
    };

    const res = await onSubmitOrder(payload);
    if (res.ok) {
      router.push(`/don-hang/${res.order.id}`);
    }
  }

  const fieldErrors = { ...(submitError?.fieldErrors ?? {}), ...localErrors };
  const errorMessage =
    submitError?.general.message ??
    (Object.keys(localErrors).length > 0 ? localErrors.paid_date || localErrors.items || "Vui lòng kiểm tra lại các trường bắt buộc." : null);

  return (
    <form
      onSubmit={handleSubmit}
      className="ncg-card flex flex-col"
      style={{ padding: "var(--space-xl)", gap: "var(--space-xl)" }}
      noValidate
    >
      {errorMessage && (
        <Alert
          variant="error"
          code={submitError?.general.code ?? "VAL-001"}
          message={errorMessage}
        />
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Select
          id="hist-branch"
          label="Chi nhánh"
          requiredMark
          value={branchId}
          error={fieldErrors.branch_id ?? null}
          onChange={(e) => setBranchId(e.target.value)}
        >
          <option value="">-- Chọn chi nhánh --</option>
          {activeBranches.map((b) => (
            <option key={String(b.id)} value={String(b.id)}>
              {b.name} ({b.code})
            </option>
          ))}
        </Select>

        <Input
          id="hist-paid-date"
          label="Ngày bán"
          requiredMark
          type="date"
          max={todayYmd}
          value={paidDate}
          error={fieldErrors.paid_date ?? null}
          onChange={(e) => setPaidDate(e.target.value)}
        />

        <Select
          id="hist-payment-method"
          label="Hình thức thanh toán"
          requiredMark
          value={paymentMethod}
          onChange={(e) => setPaymentMethod(e.target.value as "CASH" | "BANK_TRANSFER")}
        >
          <option value="CASH">Tiền mặt</option>
          <option value="BANK_TRANSFER">Chuyển khoản</option>
        </Select>
      </div>

      <HistoricalOrderCustomerSection
        deliveryMethod={deliveryMethod}
        setDeliveryMethod={setDeliveryMethod}
        isWalkIn={isWalkIn}
        setIsWalkIn={setIsWalkIn}
        customerPhone={customerPhone}
        setCustomerPhone={setCustomerPhone}
        customerName={customerName}
        setCustomerName={setCustomerName}
        deliveryAddress={deliveryAddress}
        setDeliveryAddress={setDeliveryAddress}
        suggestions={suggestions}
        searchingCustomer={searchingCustomer}
        onLookupCustomer={onLookupCustomer}
        onPickSuggestion={handlePickSuggestion}
        fieldErrors={fieldErrors}
      />

      <HistoricalOrderItemsSection
        products={products}
        draftItems={draftItems}
        errorMessage={fieldErrors.items ?? null}
        onChangeItem={(index, patch) =>
          setDraftItems((prev) => prev.map((row, i) => (i === index ? { ...row, ...patch } : row)))
        }
        onAddItem={() =>
          setDraftItems((prev) => [
            ...prev,
            { product_id: products[0] ? String(products[0].id) : "", product_combo_id: "", paid_quantity: "1" },
          ])
        }
        onRemoveItem={(index) => setDraftItems((prev) => prev.filter((_, i) => i !== index))}
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Input
          id="hist-cogs"
          label="Tổng giá vốn (VND)"
          placeholder="Tự điền theo giá vốn tham chiếu, sửa tay được"
          type="number"
          min={0}
          value={cogsInput}
          error={fieldErrors.historical_cogs_vnd ?? null}
          onChange={(e) => {
            setCogsTouched(true);
            setCogsInput(e.target.value);
          }}
        />

        <Input
          id="hist-note"
          label="Ghi chú"
          maxLength={MAX_NOTE_LENGTH}
          placeholder="Ví dụ: Nhập bù đơn Notion ngày 18/12"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </div>

      <div className="flex flex-col" style={{ gap: "var(--space-sm)" }}>
        <label className="ncg-touch-target flex items-center gap-2">
          <input
            id="hist-apply-loyalty"
            type="checkbox"
            checked={applyLoyalty}
            disabled={isWalkIn}
            onChange={(e) => setApplyLoyalty(e.target.checked)}
            className="h-5 w-5"
          />
          <span>Cộng điểm thẻ tích điểm (áp dụng khi từ 5 hũ trở lên)</span>
        </label>

        <label className="ncg-touch-target flex items-center gap-2">
          <input
            id="hist-create-reminder"
            type="checkbox"
            checked={createCareReminder}
            disabled={isWalkIn}
            onChange={(e) => setCreateCareReminder(e.target.checked)}
            className="h-5 w-5"
          />
          <span>Tạo nhắc chăm sóc khách (chỉ khi ngày đến hạn chưa qua)</span>
        </label>

        <p style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}>
          Đơn lịch sử không trừ tồn kho FEFO và không ghi sổ quỹ chi nhánh.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="primary" loading={submitting} loadingText="Đang lưu...">
          Lưu đơn lịch sử
        </Button>
        <Button type="button" variant="secondary" onClick={() => router.push("/don-hang")}>
          Hủy
        </Button>
      </div>
    </form>
  );
}

export default HistoricalOrderForm;
