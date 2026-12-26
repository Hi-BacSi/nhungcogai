"use client";

import type { FundingSource, IngredientReceiptItem, IngredientStockRow, PaymentChannel } from "@/api/ingredients";

export const FUNDING_SOURCE_LABEL: Record<FundingSource, string> = {
  BRANCH_FUND: "Quỹ chi nhánh",
  EXTERNAL_OUT_OF_POCKET: "Chi riêng ngoài quỹ",
};

export const PAYMENT_CHANNEL_LABEL: Record<PaymentChannel, string> = {
  CASH: "Tiền mặt",
  BANK_TRANSFER: "Chuyển khoản",
};

export function formatVnd(amount: number): string {
  return `${Math.round(amount).toLocaleString("vi-VN")} đ`;
}

export function formatQty(amount: number): string {
  return Number(amount).toLocaleString("vi-VN", { maximumFractionDigits: 3 });
}

export function formatDate(ymd: string): string {
  const parts = ymd.slice(0, 10).split("-");
  return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : ymd;
}

export interface IngredientStockTableProps {
  stock: IngredientStockRow[];
  branchLabel: (branchId: number) => string;
}

/** Bảng tồn nguyên liệu hiện tại theo chi nhánh. */
export function IngredientStockTable({ stock, branchLabel }: IngredientStockTableProps) {
  return (
    <div className="ncg-card overflow-x-auto" style={{ padding: "var(--space-xl)", border: "1px solid var(--color-border)", borderRadius: "var(--radius-card)" }}>
      <h2 className="font-semibold" style={{ color: "var(--color-text)", marginBottom: "var(--space-md)" }}>
        Tồn nguyên liệu hiện tại
      </h2>
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b" style={{ borderColor: "var(--color-border)", color: "var(--color-text-muted)" }}>
            <th className="p-2">Chi nhánh</th>
            <th className="p-2">Nguyên liệu</th>
            <th className="p-2">ĐVT</th>
            <th className="p-2 text-right">Tồn hiện tại</th>
            <th className="p-2 text-right">Số lô còn hàng</th>
          </tr>
        </thead>
        <tbody>
          {stock.map((row) => (
            <tr key={`${row.branch_id}-${row.ingredient_id}`} className="border-b last:border-b-0" style={{ borderColor: "var(--color-border)" }}>
              <td className="p-2">{branchLabel(row.branch_id)}</td>
              <td className="p-2 font-medium">{row.ingredient_name}</td>
              <td className="p-2">{row.unit}</td>
              <td className="p-2 text-right ncg-num">{formatQty(row.on_hand)} {row.unit}</td>
              <td className="p-2 text-right ncg-num">{row.lots.length}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export interface IngredientReceiptsTableProps {
  receipts: IngredientReceiptItem[];
}

/** Bảng lịch sử phiếu nhập kho (lô FIFO). */
export function IngredientReceiptsTable({ receipts }: IngredientReceiptsTableProps) {
  return (
    <div className="ncg-card overflow-x-auto" style={{ padding: "var(--space-xl)", border: "1px solid var(--color-border)", borderRadius: "var(--radius-card)" }}>
      <h2 className="font-semibold" style={{ color: "var(--color-text)", marginBottom: "var(--space-md)" }}>
        Lịch sử lô nhập kho (FIFO)
      </h2>
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b" style={{ borderColor: "var(--color-border)", color: "var(--color-text-muted)" }}>
            <th className="p-2">Mã phiếu</th>
            <th className="p-2">Ngày nhập</th>
            <th className="p-2">Chi nhánh</th>
            <th className="p-2">Nguyên liệu</th>
            <th className="p-2 text-right">SL nhập</th>
            <th className="p-2 text-right">Còn lại</th>
            <th className="p-2 text-right">Đơn giá</th>
            <th className="p-2">Nguồn tiền</th>
            <th className="p-2">Ghi chú</th>
          </tr>
        </thead>
        <tbody>
          {receipts.map((r) => (
            <tr key={r.id} className="border-b last:border-b-0" style={{ borderColor: "var(--color-border)" }}>
              <td className="p-2 font-medium">{r.receipt_code}</td>
              <td className="p-2 whitespace-nowrap">{formatDate(r.received_date)}</td>
              <td className="p-2">{r.branch_name}</td>
              <td className="p-2">{r.ingredient_name}</td>
              <td className="p-2 text-right ncg-num">{formatQty(r.quantity_received)}</td>
              <td className="p-2 text-right ncg-num">{formatQty(r.remaining_quantity)}</td>
              <td className="p-2 text-right ncg-num">{formatVnd(r.unit_cost_vnd)}</td>
              <td className="p-2">{FUNDING_SOURCE_LABEL[r.funding_source] ?? r.funding_source}</td>
              <td className="p-2">{r.note ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
