"use client";

import type { ProductOption } from "@/api/products";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { MoneyText } from "@/components/ui/MoneyText";
import { Select } from "@/components/ui/Select";
import type { HistoricalDraftItem } from "@/lib/historical-order";
import { buildHistoricalPreviewLines } from "@/lib/historical-order";

export interface HistoricalOrderItemsSectionProps {
  products: ProductOption[];
  draftItems: HistoricalDraftItem[];
  onChangeItem: (index: number, patch: Partial<HistoricalDraftItem>) => void;
  onAddItem: () => void;
  onRemoveItem: (index: number) => void;
  errorMessage?: string | null;
}

/** Danh sách chọn sản phẩm/combo & số hộp trả tiền cho SCR-17 (UC-37). */
export function HistoricalOrderItemsSection({
  products,
  draftItems,
  onChangeItem,
  onAddItem,
  onRemoveItem,
  errorMessage = null,
}: HistoricalOrderItemsSectionProps) {
  const previews = buildHistoricalPreviewLines(draftItems, products);

  return (
    <div className="flex flex-col" style={{ gap: "var(--space-lg)" }}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold" style={{ fontSize: "var(--text-heading-sm)" }}>
          Sản phẩm gồm hộp trả tiền
        </h2>
        <Button type="button" variant="secondary" size="sm" onClick={onAddItem}>
          + Thêm dòng
        </Button>
      </div>

      {draftItems.map((row, index) => {
        const product = products.find((p) => String(p.id) === String(row.product_id));
        const preview = previews.find(
          (line) =>
            line.productId === Number(runSafeInt(row.product_id)) &&
            line.productComboId === (row.product_combo_id ? Number(row.product_combo_id) : null),
        );
        return (
          <div
            key={`${index}-${row.product_id}`}
            className="rounded-md p-3"
            style={{ border: "1px solid var(--color-border)", gap: "var(--space-md)" }}
          >
            <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
              <div className="md:col-span-5">
                <Select
                  id={`hist-item-product-${index}`}
                  label="Sản phẩm"
                  requiredMark
                  value={row.product_id}
                  onChange={(e) => onChangeItem(index, { product_id: e.target.value, product_combo_id: "" })}
                >
                  <option value="">-- Chọn sản phẩm --</option>
                  {products.map((item) => (
                    <option key={String(item.id)} value={String(item.id)}>
                      {item.name}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="md:col-span-3">
                <Select
                  id={`hist-item-combo-${index}`}
                  label="Combo (tùy chọn)"
                  value={row.product_combo_id}
                  onChange={(e) => onChangeItem(index, { product_combo_id: e.target.value })}
                >
                  <option value="">Mua lẻ từng hũ</option>
                  {(product?.combos ?? []).map((combo) => (
                    <option key={String(combo.id)} value={String(combo.id)}>
                      {combo.name} (tặng {combo.bonus_quantity})
                    </option>
                  ))}
                </Select>
              </div>

              <div className="md:col-span-2">
                <Input
                  id={`hist-item-qty-${index}`}
                  label="Số lượng"
                  requiredMark
                  type="number"
                  min={1}
                  value={row.paid_quantity}
                  onChange={(e) => onChangeItem(index, { paid_quantity: e.target.value })}
                />
              </div>

              <div className="flex items-end md:col-span-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={draftItems.length <= 1}
                  onClick={() => onRemoveItem(index)}
                >
                  Xóa dòng
                </Button>
              </div>
            </div>

            {preview && (
              <p style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}>
                Hũ trả tiền: {preview.paidQuantity} · Tặng combo: {preview.bonusQuantity} · Thành tiền:{" "}
                <MoneyText amountVnd={preview.lineTotalVnd} />
              </p>
            )}
          </div>
        );
      })}

      {errorMessage && (
        <p role="alert" style={{ color: "var(--color-error)", fontSize: "var(--text-caption)" }}>
          {errorMessage}
        </p>
      )}
    </div>
  );
}

function runSafeInt(val: string): string {
  const n = Number(val);
  return Number.isInteger(n) && n > 0 ? String(n) : "";
}

export default HistoricalOrderItemsSection;
