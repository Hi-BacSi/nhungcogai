"use client";

const VND_FORMATTER = new Intl.NumberFormat("vi-VN");

export interface MoneyTextProps {
  amountVnd: number | string | null | undefined;
  className?: string;
}

/**
 * Định dạng tiền VND chuẩn Việt Nam (tabular-nums để thẳng hàng khi đối chiếu).
 */
export function MoneyText({ amountVnd, className = "" }: MoneyTextProps) {
  const num = Number(amountVnd ?? 0);
  const safeValue = Number.isFinite(num) ? Math.round(num) : 0;
  return (
    <span className={`ncg-num whitespace-nowrap ${className}`}>
      {VND_FORMATTER.format(safeValue)} đ
    </span>
  );
}

export default MoneyText;
