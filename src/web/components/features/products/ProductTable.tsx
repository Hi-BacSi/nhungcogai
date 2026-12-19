"use client";

import type { ProductItem } from "@/api/products";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { MoneyText } from "@/components/ui/MoneyText";

export interface ProductTableProps {
  products: ProductItem[];
  canViewCost: boolean;
  isAdmin: boolean;
  onEdit: (product: ProductItem) => void;
  onToggleStatus: (product: ProductItem) => void;
}

export function ProductTable({
  products,
  canViewCost,
  isAdmin,
  onEdit,
  onToggleStatus,
}: ProductTableProps) {
  return (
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
            <th className="py-3 pr-4">Mã</th>
            <th className="py-3 pr-4">Tên sản phẩm</th>
            <th className="py-3 pr-4">Hạn dùng</th>
            <th className="py-3 pr-4">Giá bán</th>
            {canViewCost && <th className="py-3 pr-4">Giá vốn</th>}
            <th className="py-3 pr-4">Trạng thái</th>
            {isAdmin && <th className="py-3 text-right">Thao tác</th>}
          </tr>
        </thead>
        <tbody>
          {products.map((product) => {
            const isActive = product.status === "ACTIVE";
            return (
              <tr
                key={String(product.id)}
                style={{ borderBottom: "1px solid var(--color-border)" }}
              >
                <td className="py-3 pr-4" style={{ color: "var(--color-text-muted)" }}>
                  SP{String(product.id).padStart(2, "0")}
                </td>
                <td className="py-3 pr-4 font-medium">{product.name}</td>
                <td className="py-3 pr-4 ncg-num">{product.shelf_life_days} ngày</td>
                <td className="py-3 pr-4">
                  <MoneyText amountVnd={product.unit_sale_price_vnd} />
                </td>
                {canViewCost && (
                  <td className="py-3 pr-4">
                    <MoneyText amountVnd={product.unit_ref_cost_vnd ?? 0} />
                  </td>
                )}
                <td className="py-3 pr-4">
                  <Badge
                    label={isActive ? "Đang bán" : "Ngưng bán"}
                    tone={isActive ? "success" : "neutral"}
                  />
                </td>
                {isAdmin && (
                  <td className="py-3 text-right">
                    <div className="flex flex-nowrap justify-end gap-1.5">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => onEdit(product)}
                      >
                        Sửa
                      </Button>
                      <Button
                        type="button"
                        variant={isActive ? "danger" : "primary"}
                        size="sm"
                        onClick={() => onToggleStatus(product)}
                      >
                        {isActive ? "Ngưng bán" : "Mở bán lại"}
                      </Button>
                    </div>
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default ProductTable;
