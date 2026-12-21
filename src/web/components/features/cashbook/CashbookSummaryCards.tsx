"use client";

import { useState } from "react";

import type { CashbookSummary } from "@/api/cashbook";
import { Input } from "@/components/ui/Input";
import { MoneyText } from "@/components/ui/MoneyText";
import { formatVnd, formatSignedVnd } from "@/components/features/cashbook/cashbook-utils";

export interface CashbookSummaryCardsProps {
  summary: CashbookSummary;
  canReconcile: boolean;
}

/**
 * 2 thẻ số dư tách biệt Tiền mặt / Chuyển khoản + tổng thu/chi trong kỳ + ô đối chiếu thực tế (chỉ đọc).
 */
export function CashbookSummaryCards({ summary, canReconcile }: CashbookSummaryCardsProps) {
  const [actualCashInput, setActualCashInput] = useState<string>("");
  const [actualBankInput, setActualBankInput] = useState<string>("");

  const actualCashNum = actualCashInput.trim() === "" ? null : Number(actualCashInput);
  const actualBankNum = actualBankInput.trim() === "" ? null : Number(actualBankInput);

  const cashDiff =
    actualCashNum != null && Number.isFinite(actualCashNum)
      ? actualCashNum - summary.balances.CASH
      : null;
  const bankDiff =
    actualBankNum != null && Number.isFinite(actualBankNum)
      ? actualBankNum - summary.balances.BANK_TRANSFER
      : null;

  const cardStyle: React.CSSProperties = {
    padding: "var(--space-xl)",
    border: "1px solid var(--color-border)",
    borderRadius: "var(--radius-card)",
    backgroundColor: "var(--color-bg)",
    boxShadow: "var(--shadow-card)",
  };

  return (
    <div className="flex flex-col" style={{ gap: "var(--space-xl)" }}>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="ncg-card" style={cardStyle}>
          <p
            className="font-semibold uppercase tracking-wide"
            style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}
          >
            Số dư tiền mặt
          </p>
          <p
            className="mt-2 font-bold"
            style={{ color: "var(--color-text)", fontSize: "var(--text-heading-page)" }}
          >
            <MoneyText amountVnd={summary.balances.CASH} />
          </p>
          {canReconcile && (
            <div className="mt-4 flex flex-col" style={{ gap: "var(--space-sm)" }}>
              <Input
                id="reconcile-actual-cash"
                label="Tiền mặt thực tế kiểm kê (VND)"
                type="number"
                inputMode="numeric"
                min={0}
                placeholder="Nhập số tiền đếm thực tế"
                value={actualCashInput}
                onChange={(e) => setActualCashInput(e.target.value)}
              />
              {cashDiff !== null && (
                <p
                  className="ncg-num"
                  style={{
                    color: cashDiff === 0 ? "var(--color-success)" : "var(--color-error)",
                    fontSize: "var(--text-body)",
                  }}
                >
                  Chênh lệch (Thực tế − Sổ quỹ):{" "}
                  {cashDiff === 0 ? "Khớp 0 đ" : formatSignedVnd(cashDiff)}
                </p>
              )}
            </div>
          )}
        </div>

        <div className="ncg-card" style={cardStyle}>
          <p
            className="font-semibold uppercase tracking-wide"
            style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}
          >
            Số dư chuyển khoản
          </p>
          <p
            className="mt-2 font-bold"
            style={{ color: "var(--color-text)", fontSize: "var(--text-heading-page)" }}
          >
            <MoneyText amountVnd={summary.balances.BANK_TRANSFER} />
          </p>
          {canReconcile && (
            <div className="mt-4 flex flex-col" style={{ gap: "var(--space-sm)" }}>
              <Input
                id="reconcile-actual-bank"
                label="Chuyển khoản thực tế kiểm kê (VND)"
                type="number"
                inputMode="numeric"
                min={0}
                placeholder="Nhập số tiền đối chiếu thực tế"
                value={actualBankInput}
                onChange={(e) => setActualBankInput(e.target.value)}
              />
              {bankDiff !== null && (
                <p
                  className="ncg-num"
                  style={{
                    color: bankDiff === 0 ? "var(--color-success)" : "var(--color-error)",
                    fontSize: "var(--text-body)",
                  }}
                >
                  Chênh lệch (Thực tế − Sổ quỹ):{" "}
                  {bankDiff === 0 ? "Khớp 0 đ" : formatSignedVnd(bankDiff)}
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      <div
        className="ncg-card flex flex-wrap items-center justify-between gap-4"
        style={{
          ...cardStyle,
          padding: "var(--space-lg) var(--space-xl)",
        }}
      >
        <div className="flex flex-col">
          <span style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}>
            Tổng số dư quỹ hiện tại
          </span>
          <strong className="ncg-num" style={{ fontSize: "var(--text-heading-sm)" }}>
            <MoneyText amountVnd={summary.balances.total_vnd} />
          </strong>
        </div>

        <div className="flex flex-col">
          <span style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}>
            Tổng thu trong kỳ
          </span>
          <strong
            className="ncg-num"
            style={{ color: "var(--color-success)", fontSize: "var(--text-heading-sm)" }}
          >
            +{formatVnd(summary.period_totals.inflow_vnd)}
          </strong>
        </div>

        <div className="flex flex-col">
          <span style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}>
            Tổng chi trong kỳ
          </span>
          <strong
            className="ncg-num"
            style={{ color: "var(--color-error)", fontSize: "var(--text-heading-sm)" }}
          >
            -{formatVnd(summary.period_totals.outflow_vnd)}
          </strong>
        </div>

        <div className="flex flex-col">
          <span style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}>
            Chênh lệch nộp thu hộ gần nhất
          </span>
          <strong
            className="ncg-num"
            style={{
              color:
                summary.latest_remittance_variance_vnd === 0
                  ? "var(--color-text)"
                  : "var(--color-error)",
              fontSize: "var(--text-heading-sm)",
            }}
          >
            {formatSignedVnd(summary.latest_remittance_variance_vnd)}
          </strong>
        </div>
      </div>
    </div>
  );
}

export default CashbookSummaryCards;
