/**
 * lib/historical-order.ts — Hàm thuần tính toán cho màn hình SCR-17 (UC-37).
 */

import type { ProductOption } from "@/api/products";

export interface HistoricalDraftItem {
  product_id: string;
  product_combo_id: string;
  paid_quantity: string;
}

export interface HistoricalLinePreview {
  productId: number;
  productComboId: number | null;
  paidQuantity: number;
  bonusQuantity: number;
  lineTotalVnd: number;
  totalQuantity: number;
  refCogsVnd: number;
  isLoyaltyEligible: boolean;
}

interface ProductWithRefCost extends ProductOption {
  unit_ref_cost_vnd?: number;
}

/** Tra cứu sản phẩm & combo để tính trước dòng hàng và giá vốn tham chiếu. */
export function buildHistoricalPreviewLines(
  draftItems: HistoricalDraftItem[],
  products: ProductOption[],
): HistoricalLinePreview[] {
  const productMap = new Map(products.map((p) => [String(p.id), p as ProductWithRefCost]));
  const lines: HistoricalLinePreview[] = [];
  for (const row of draftItems) {
    const product = productMap.get(String(row.product_id));
    const qty = Number(row.paid_quantity);
    if (!product || !Number.isInteger(qty) || qty <= 0) continue;
    const combo = row.product_combo_id
      ? product.combos.find((c) => String(c.id) === String(row.product_combo_id))
      : null;
    const paidQuantity = combo ? qty * Number(combo.paid_quantity) : qty;
    const bonusQuantity = combo ? qty * Number(combo.bonus_quantity) : 0;
    const lineTotalVnd = combo
      ? qty * Number(combo.combo_price_vnd)
      : qty * Number(product.unit_sale_price_vnd);
    const totalQuantity = paidQuantity + bonusQuantity;
    const refCost = Number(product.unit_ref_cost_vnd ?? 0);
    lines.push({
      productId: Number(product.id),
      productComboId: combo ? Number(combo.id) : null,
      paidQuantity,
      bonusQuantity,
      lineTotalVnd,
      totalQuantity,
      refCogsVnd: totalQuantity * refCost,
      isLoyaltyEligible: Boolean(product.is_loyalty_eligible),
    });
  }
  return lines;
}

/** Tổng hợp tổng hộp tặng combo, tiền hàng và giá vốn tham chiếu từ các dòng xem trước. */
export function summarizeHistoricalPreview(lines: HistoricalLinePreview[]): {
  subtotalVnd: number;
  bonusQuantity: number;
  referenceCogsVnd: number;
  eligiblePaidQuantity: number;
} {
  return lines.reduce(
    (acc, line) => ({
      subtotalVnd: acc.subtotalVnd + line.lineTotalVnd,
      bonusQuantity: acc.bonusQuantity + line.bonusQuantity,
      referenceCogsVnd: acc.referenceCogsVnd + line.refCogsVnd,
      eligiblePaidQuantity:
        acc.eligiblePaidQuantity + (line.isLoyaltyEligible ? line.paidQuantity : 0),
    }),
    { subtotalVnd: 0, bonusQuantity: 0, referenceCogsVnd: 0, eligiblePaidQuantity: 0 },
  );
}

/** Chuẩn hóa ngày bán quá khứ & kiểm tra lỗi cơ bản phía giao diện trước khi gọi API. */
export function validateHistoricalFormBasics(params: {
  branchId: string;
  paidDate: string;
  todayYmd: string;
  isWalkIn: boolean;
  customerPhone: string;
  customerName: string;
  draftItems: HistoricalDraftItem[];
  cogsRaw: string;
}): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!params.branchId) errors.branch_id = "Vui lòng chọn chi nhánh.";
  if (!params.paidDate) {
    errors.paid_date = "Vui lòng chọn ngày bán.";
  } else if (params.paidDate > params.todayYmd) {
    errors.paid_date = "Ngày đã chọn không hợp lệ, vui lòng chọn ngày trong quá khứ hoặc hôm nay.";
  }
  if (!params.isWalkIn) {
    if (!params.customerPhone.trim()) {
      errors.customer_phone = "Vui lòng nhập số điện thoại khách hàng.";
    }
    if (!params.customerName.trim()) {
      errors.customer_name = "Vui lòng nhập tên khách hàng.";
    }
  }
  if (params.draftItems.length === 0) {
    errors.items = "Vui lòng chọn ít nhất một sản phẩm/combo với số hộp lớn hơn 0.";
  } else {
    const hasInvalidRow = params.draftItems.some((row) => {
      const productId = Number(row.product_id);
      const qty = Number(row.paid_quantity);
      return !Number.isInteger(productId) || productId <= 0 || !Number.isInteger(qty) || qty <= 0;
    });
    if (hasInvalidRow) {
      errors.items = "Vui lòng chọn sản phẩm và số hộp lớn hơn 0 cho mọi dòng hàng.";
    }
  }
  if (params.cogsRaw.trim() !== "") {
    const cogs = Number(params.cogsRaw);
    if (!Number.isInteger(cogs) || cogs < 0) {
      errors.historical_cogs_vnd = "Tổng giá vốn phải là số nguyên không âm.";
    }
  }
  return errors;
}
