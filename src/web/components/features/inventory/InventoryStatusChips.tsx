"use client";

import type { ExpiryStatus } from "@/api/inventory";

export const STATUS_CHIPS: Array<{ value: ExpiryStatus | ""; label: string }> = [
  { value: "", label: "Tất cả" },
  { value: "CON_HAN", label: "Còn hạn" },
  { value: "SAP_HET_HAN", label: "Sắp hết hạn" },
  { value: "DA_QUA_HAN", label: "Đã quá hạn" },
];

export interface InventoryStatusChipsProps {
  activeStatus: ExpiryStatus | "";
  onStatusChange: (status: ExpiryStatus | "") => void;
}

/** Cụm chip lọc trạng thái hạn dùng cho `SCR-04`. */
export function InventoryStatusChips({
  activeStatus,
  onStatusChange,
}: InventoryStatusChipsProps) {
  return (
    <div
      className="flex flex-wrap items-center gap-2"
      role="group"
      aria-label="Lọc trạng thái hạn dùng"
    >
      {STATUS_CHIPS.map((chip) => {
        const active = activeStatus === chip.value;
        return (
          <button
            key={chip.value || "all"}
            type="button"
            aria-pressed={active}
            onClick={() => onStatusChange(chip.value)}
            className="ncg-touch-target px-3 text-sm font-medium"
            style={{
              borderRadius: "9999px",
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
  );
}

export default InventoryStatusChips;
