"use client";

import type { InventorySummary } from "@/api/inventory";
import { formatQuantity } from "./inventory-utils";

export interface InventorySummaryCardsProps {
  summary: InventorySummary;
  /** `SALE_CSKH` chỉ thấy nổi bật thẻ Tồn khả dụng (không thấy giá vốn). */
  isSaleOnly?: boolean;
}

interface KpiCard {
  testId: string;
  title: string;
  value: number;
  accent: string;
  hint?: string;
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
  const cards: KpiCard[] = [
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
        {cards.map((card) => {
          const isHighlighted = isSaleOnly && card.testId === "kpi-available";
          return (
            <div
              key={card.testId}
              data-testid={card.testId}
              className="ncg-card flex flex-col"
              style={{
                padding: "var(--space-xl)",
                gap: "var(--space-sm)",
                border: isHighlighted
                  ? "2px solid var(--color-primary)"
                  : "1px solid var(--color-border)",
                borderRadius: "var(--radius-card)",
                backgroundColor: "var(--color-bg)",
              }}
            >
              <p
                className="font-semibold uppercase tracking-wide"
                style={{
                  color: "var(--color-text-muted)",
                  fontSize: "var(--text-caption)",
                }}
              >
                {card.title}
              </p>
              <p
                className="ncg-num font-semibold"
                data-testid={`${card.testId}-value`}
                style={{
                  color: card.accent,
                  fontSize: "var(--text-heading-page)",
                  lineHeight: 1.2,
                }}
              >
                {formatQuantity(card.value)}
              </p>
            </div>
          );
        })}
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