"use client";

import type { PnlBranchBreakdown, PnlReportResponse } from "@/api/reports";
import { Badge } from "@/components/ui/Badge";
import { MoneyText } from "@/components/ui/MoneyText";
import { BRANCH_STATUS } from "@/lib/constants";

export interface PnlBranchCardsProps {
  report: PnlReportResponse;
}

interface CardConfig {
  key: string;
  title: string;
  block: PnlBranchBreakdown;
}

function PnlBranchCard({ title, block }: Omit<CardConfig, "key">) {
  const isNotOpened = block.branch_status === BRANCH_STATUS.NOT_OPENED;
  const netNegative = block.net_profit_vnd < 0;

  return (
    <article
      className="ncg-card flex flex-col"
      style={{ padding: "var(--space-lg)", gap: "var(--space-sm)" }}
      data-testid={`pnl-card-${block.branch_code || "TOTAL"}`}
    >
      <div className="flex items-start justify-between gap-2">
        <h2
          className="font-semibold uppercase tracking-wide"
          style={{ color: "var(--color-text)", fontSize: "var(--text-caption)" }}
        >
          {title}
        </h2>
        {isNotOpened && <Badge label="Chưa khai trương" tone="neutral" />}
      </div>

      <dl className="flex flex-col" style={{ gap: "4px", fontSize: "var(--text-body)" }}>
        <div className="flex items-center justify-between gap-2">
          <dt style={{ color: "var(--color-text-muted)" }}>Doanh thu thực thu</dt>
          <dd>
            <MoneyText amountVnd={block.actual_revenue_vnd} />
          </dd>
        </div>
        <div className="flex items-center justify-between gap-2">
          <dt style={{ color: "var(--color-text-muted)" }}>Giá vốn (+tặng)</dt>
          <dd>
            <MoneyText amountVnd={block.cogs_vnd} />
          </dd>
        </div>
        <div className="flex items-center justify-between gap-2">
          <dt style={{ color: "var(--color-text-muted)" }}>Hao hụt · Vận hành · Marketing</dt>
          <dd>
            <MoneyText
              amountVnd={
                block.wastage_cost_vnd + block.operating_cost_vnd + block.marketing_cost_vnd
              }
            />
          </dd>
        </div>
      </dl>

      <hr style={{ borderColor: "var(--color-border)" }} />

      <div className="flex items-center justify-between gap-2">
        <span
          className="font-semibold"
          style={{ color: "var(--color-text)", fontSize: "var(--text-body)" }}
        >
          Lợi nhuận ròng
        </span>
        <span
          className="font-semibold"
          style={{
            color: netNegative ? "var(--color-error)" : "var(--color-success)",
            fontSize: "var(--text-body)",
          }}
        >
          <MoneyText amountVnd={block.net_profit_vnd} />
        </span>
      </div>
    </article>
  );
}

/** 3 thẻ KPI song song: `Chi nhánh Sài Gòn`, `Chi nhánh Bảo Lộc`, `Tổng hợp toàn hệ thống`. */
export function PnlBranchCards({ report }: PnlBranchCardsProps) {
  const cards: CardConfig[] = [
    { key: "SG", title: "Chi nhánh Sài Gòn", block: report.branches.SG },
    { key: "BL", title: "Chi nhánh Bảo Lộc", block: report.branches.BL },
    {
      key: "TOTAL",
      title: "Tổng hợp toàn hệ thống",
      block: { ...report.total, branch_code: "TOTAL" },
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
      {cards.map((card) => (
        <PnlBranchCard key={card.key} title={card.title} block={card.block} />
      ))}
    </div>
  );
}

export default PnlBranchCards;
