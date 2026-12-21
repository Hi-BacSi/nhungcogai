"use client";

import type { InventorySummary } from "@/api/inventory";
import { KpiCard } from "@/components/features/inventory/KpiCard";
import { formatQuantity } from "@/components/features/inventory/inventory-utils";

export interface InventorySummaryCardsProps {
  summary: InventorySummary;
  /** `SALE_CSKH` chỉ thấy nổi bật thẻ Tồn khả dụng (không thấy giá vốn). */
  isSaleOnly?: boolean;
}

interface KpiConfig {
  testId: string;
  title: string;
  value: number;
  accent: string;
}

/**
 * 3 thẻ KPI của `SCR-04`: Tồn khả dụng để bán, Sắp hết hạn, Đã quá hạn.
 *
 * Mọi số lấy trực tiếp từ `summary` do backend tính theo `branch_id + product_id + q + from/to`
 * (không lọc theo chip `status` để KPI toàn tủ luôn ổn định).
 */
export function InventorySummaryCards({
  summary,
  isSaleOnly = false,
}: InventorySummaryCardsProps) {
  const cards: KpiConfig[] = [
    {
      testId: "kpi-available",
      title: "Tồn khả dụng để bán",
      value: summary.available_quantity,
      accent: "var(--color-primary)",
    },
    {
      testId: "kpi-expiring-soon",
      title: "Sắp hết hạn",
      value: summary.expiring_soon_quantity,
      accent: "#b45309",
    },
    {
      testId: "kpi-expired",
      title: "Đã quá hạn",
      value: summary.expired_quantity,
      accent: "var(--color-error)",
    },
  ];

  return (
    <section aria-label="Tóm tắt tồn kho tủ lạnh" className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-3">
        {cards.map((card) => (
          <KpiCard
            key={card.testId}
            testId={card.testId}
            title={card.title}
            valueLabel={formatQuantity(card.value)}
            accent={card.accent}
            highlighted={isSaleOnly && card.testId === "kpi-available"}
          />
        ))}
      </div>
      <p
        style={{
          color: "var(--color-text-muted)",
          fontSize: "var(--text-caption)",
        }}
      >
        * Tồn khả dụng chỉ tính lô Còn hạn và Sắp hết hạn (đã loại toàn bộ lô quá hạn).
      </p>
    </section>
  );
}

export default InventorySummaryCards;
