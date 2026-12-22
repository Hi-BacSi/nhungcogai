"use client";

import type { CustomerSuggestion } from "@/api/customers";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";

export interface HistoricalOrderCustomerSectionProps {
  deliveryMethod: "SELF_PICKUP" | "INTERNAL_BIKE";
  setDeliveryMethod: (value: "SELF_PICKUP" | "INTERNAL_BIKE") => void;
  isWalkIn: boolean;
  setIsWalkIn: (value: boolean) => void;
  customerPhone: string;
  setCustomerPhone: (value: string) => void;
  customerName: string;
  setCustomerName: (value: string) => void;
  deliveryAddress: string;
  setDeliveryAddress: (value: string) => void;
  suggestions: CustomerSuggestion[];
  searchingCustomer: boolean;
  onLookupCustomer: (keyword: string) => void;
  onPickSuggestion: (item: CustomerSuggestion) => void;
  fieldErrors: Record<string, string>;
}

/** Khối thông tin khách & phương thức nhận cho SCR-17 (UC-37). */
export function HistoricalOrderCustomerSection({
  deliveryMethod,
  setDeliveryMethod,
  isWalkIn,
  setIsWalkIn,
  customerPhone,
  setCustomerPhone,
  customerName,
  setCustomerName,
  deliveryAddress,
  setDeliveryAddress,
  suggestions,
  searchingCustomer,
  onLookupCustomer,
  onPickSuggestion,
  fieldErrors,
}: HistoricalOrderCustomerSectionProps) {
  return (
    <div className="flex flex-col" style={{ gap: "var(--space-lg)" }}>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Select
          id="hist-delivery-method"
          label="Phương thức nhận"
          requiredMark
          value={deliveryMethod}
          onChange={(e) => {
            const next = e.target.value as "SELF_PICKUP" | "INTERNAL_BIKE";
            setDeliveryMethod(next);
            if (next === "INTERNAL_BIKE") setIsWalkIn(false);
          }}
        >
          <option value="SELF_PICKUP">Khách tự ghé lấy</option>
          <option value="INTERNAL_BIKE">Giao xe máy</option>
        </Select>

        <label
          className="ncg-touch-target flex items-center gap-2 self-end py-2"
          style={{ color: "var(--color-text)", fontSize: "var(--text-body)" }}
        >
          <input
            id="hist-walk-in"
            type="checkbox"
            checked={isWalkIn}
            disabled={deliveryMethod !== "SELF_PICKUP"}
            onChange={(e) => setIsWalkIn(e.target.checked)}
            className="h-5 w-5"
          />
          <span>Khách vãng lai không SĐT (chỉ ghé lấy)</span>
        </label>
      </div>

      {!isWalkIn && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="flex flex-col" style={{ gap: "var(--space-sm)" }}>
            <Input
              id="hist-customer-phone"
              label="SĐT khách"
              requiredMark
              placeholder="Ví dụ: 0901234567"
              value={customerPhone}
              error={fieldErrors.customer_phone ?? null}
              onChange={(e) => {
                const next = e.target.value;
                setCustomerPhone(next);
                onLookupCustomer(next);
              }}
            />
            {searchingCustomer && (
              <p style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}>
                Đang tìm khách quen...
              </p>
            )}
            {suggestions.length > 0 && (
              <div
                className="flex flex-col rounded-md p-2"
                style={{ border: "1px solid var(--color-border)", gap: "var(--space-sm)" }}
              >
                {suggestions.map((item) => (
                  <button
                    key={String(item.id)}
                    type="button"
                    onClick={() => onPickSuggestion(item)}
                    className="ncg-touch-target text-left"
                    style={{ color: "var(--color-text)", fontSize: "var(--text-body)" }}
                  >
                    <span className="font-medium">{item.full_name}</span> · {item.phone} ·{" "}
                    {item.loyalty_stamp_count}/5 tem
                  </button>
                ))}
              </div>
            )}
          </div>

          <Input
            id="hist-customer-name"
            label="Tên khách"
            requiredMark
            placeholder="Nhập tên khách hàng"
            value={customerName}
            error={fieldErrors.customer_name ?? null}
            onChange={(e) => setCustomerName(e.target.value)}
          />
        </div>
      )}

      <Input
        id="hist-delivery-address"
        label="Địa chỉ giao hàng (nếu có)"
        placeholder="Số nhà, đường, phường, quận"
        value={deliveryAddress}
        error={fieldErrors.delivery_address ?? null}
        onChange={(e) => setDeliveryAddress(e.target.value)}
      />
    </div>
  );
}

export default HistoricalOrderCustomerSection;
