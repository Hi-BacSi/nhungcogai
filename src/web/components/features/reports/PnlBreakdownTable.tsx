"use client";

import type { PnlBranchBreakdown, PnlReportResponse } from "@/api/reports";
import { MoneyText } from "@/components/ui/MoneyText";

export interface PnlBreakdownTableProps {
  report: PnlReportResponse;
}

type MoneyKey =
  | "actual_revenue_vnd"
  | "subscription_revenue_vnd"
  | "cogs_vnd"
  | "wastage_cost_vnd"
  | "operating_cost_vnd"
  | "marketing_cost_vnd"
  | "net_profit_vnd";

const BREAKDOWN_ROWS: Array<{ key: MoneyKey; label: string; highlight?: boolean }> = [
  { key: "actual_revenue_vnd", label: "Doanh thu thực thu" },
  { key: "subscription_revenue_vnd", label: "Doanh thu gói tháng (Bản sau)" },
  { key: "cogs_vnd", label: "Giá vốn & nguyên liệu (gồm hộp tặng)" },
  { key: "wastage_cost_vnd", label: "Chi phí hao hụt (Bản sau)" },
  { key: "operating_cost_vnd", label: "Chi phí vận hành (Bản sau)" },
  { key: "marketing_cost_vnd", label: "Chi phí marketing (Bản sau)" },
  { key: "net_profit_vnd", label: "Lợi nhuận ròng", highlight: true },
];

function BreakdownCell({
  block,
  field,
  highlight,
}: {
  block: PnlBranchBreakdown;
  field: MoneyKey;
  highlight?: boolean;
}) {
  const isNetNegative = field === "net_profit_vnd" && block[field] < 0;
  return (
    <td
      className={`px-3 py-2 text-right${highlight ? " font-semibold" : ""}`}
      style={{
        color: isNetNegative ? "var(--color-error)" : "var(--color-text)",
      }}
    >
      <MoneyText amountVnd={block[field]} />
    </td>
  );
}

/** Bảng bóc tách chi tiết 7 cấu phần lãi lỗ (`Chỉ đọc`) cho 5 founder đối chiếu. */
export function PnlBreakdownTable({ report }: PnlBreakdownTableProps) {
  return (
    <section
      className="ncg-card overflow-x-auto"
      style={{ padding: "var(--space-xl)" }}
      aria-label="Bảng bóc tách chi tiết cấu phần lãi lỗ"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2
          className="font-semibold"
          style={{ color: "var(--color-text)", fontSize: "var(--text-heading-sm)" }}
        >
          Bảng bóc tách chi tiết cấu phần
        </h2>
        <span
          className="rounded px-2 py-0.5 text-xs"
          style={{
            border: "1px solid var(--color-border)",
            color: "var(--color-text-muted)",
          }}
        >
          Chỉ đọc — 5 founder
        </span>
      </div>

      <table className="w-full border-collapse text-sm">
        <thead>
          <tr style={{ borderBottom: "1px solid var(--color-border)" }}>
            <th className="px-3 py-2 text-left font-semibold">Chỉ tiêu</th>
            <th className="px-3 py-2 text-right font-semibold">Sài Gòn</th>
            <th className="px-3 py-2 text-right font-semibold">Bảo Lộc</th>
            <th className="px-3 py-2 text-right font-semibold">Tổng hợp</th>
          </tr>
        </thead>
        <tbody>
          {BREAKDOWN_ROWS.map((row) => (
            <tr
              key={row.key}
              style={{
                borderBottom: "1px solid var(--color-border)",
                backgroundColor: row.highlight ? "#faf7f2" : "transparent",
              }}
            >
              <th
                scope="row"
                className={`px-3 py-2 text-left${row.highlight ? " font-semibold" : " font-normal"}`}
                style={{ color: "var(--color-text)" }}
              >
                {row.label}
              </th>
              <BreakdownCell block={report.branches.SG} field={row.key} highlight={row.highlight} />
              <BreakdownCell block={report.branches.BL} field={row.key} highlight={row.highlight} />
              <BreakdownCell block={report.total} field={row.key} highlight={row.highlight} />
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

export default PnlBreakdownTable;
