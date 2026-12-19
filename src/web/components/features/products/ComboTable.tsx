"use client";

import type { ProductComboRow } from "@/api/products";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { MoneyText } from "@/components/ui/MoneyText";

export interface ComboTableProps {
  combos: ProductComboRow[];
  isAdmin: boolean;
  onAdd: () => void;
  onEdit: (combo: ProductComboRow) => void;
}

export function ComboTable({ combos, isAdmin, onAdd, onEdit }: ComboTableProps) {
  return (
    <div className="flex flex-col" style={{ gap: "var(--space-md)" }}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2
          className="font-semibold"
          style={{ color: "var(--color-text)", fontSize: "var(--text-heading-sm)" }}
        >
          Cấu hình Combo
        </h2>
        {isAdmin && (
          <Button type="button" variant="secondary" onClick={onAdd}>
            + Thêm Combo
          </Button>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr
              style={{
                backgroundColor: "#fafaf9",
                borderBottom: "1px solid var(--color-border)",
                color: "var(--color-text-muted)",
                fontSize: "var(--text-caption)",
              }}
            >
              <th className="py-3 pr-4">Sản phẩm</th>
              <th className="py-3 pr-4">Tên combo</th>
              <th className="py-3 pr-4">Số hộp mua</th>
              <th className="py-3 pr-4">Giá bán</th>
              <th className="py-3 pr-4">Hộp tặng</th>
              <th className="py-3 pr-4">Trạng thái</th>
              {isAdmin && <th className="py-3 text-right">Thao tác</th>}
            </tr>
          </thead>
          <tbody>
            {combos.length === 0 ? (
              <tr>
                <td
                  colSpan={isAdmin ? 7 : 6}
                  className="py-4"
                  style={{ color: "var(--color-text-muted)" }}
                >
                  Chưa có cấu hình combo.
                </td>
              </tr>
            ) : (
              combos.map((combo) => (
                <tr
                  key={String(combo.id)}
                  style={{ borderBottom: "1px solid var(--color-border)" }}
                >
                  <td className="py-3 pr-4">{combo.product_name}</td>
                  <td className="py-3 pr-4 font-medium">{combo.name}</td>
                  <td className="py-3 pr-4 ncg-num">{combo.paid_quantity} hộp</td>
                  <td className="py-3 pr-4">
                    <MoneyText amountVnd={combo.combo_price_vnd} />
                  </td>
                  <td className="py-3 pr-4 ncg-num">{combo.bonus_quantity} hộp</td>
                  <td className="py-3 pr-4">
                    <Badge
                      label={combo.is_active ? "Đang mở" : "Tạm ẩn"}
                      tone={combo.is_active ? "success" : "neutral"}
                    />
                  </td>
                  {isAdmin && (
                    <td className="py-3 text-right">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => onEdit(combo)}
                      >
                        Sửa
                      </Button>
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default ComboTable;
