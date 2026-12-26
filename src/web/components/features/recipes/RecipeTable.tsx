"use client";

import type { RecipeItem } from "@/api/recipes";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";

function formatQty(value: number): string {
  return Number(value).toLocaleString("vi-VN", { maximumFractionDigits: 3 });
}

export interface RecipeTableProps {
  recipes: RecipeItem[];
  canEdit: boolean;
  onEdit: (recipe: RecipeItem) => void;
}

function RecipeItemsList({ recipe }: { recipe: RecipeItem }) {
  if (!recipe.items?.length) {
    return <span style={{ color: "var(--color-text-muted)" }}>Chưa có nguyên liệu</span>;
  }
  return (
    <ul className="flex flex-col" style={{ gap: "2px", fontSize: "var(--text-caption)" }}>
      {recipe.items.map((item) => (
        <li key={item.ingredient_id} className="ncg-num">
          {item.ingredient_name ?? `#${item.ingredient_id}`}: {formatQty(item.quantity_per_batch)} {item.unit ?? ""}
        </li>
      ))}
    </ul>
  );
}

/** Bảng danh sách định mức công thức theo chi nhánh (SCR-20). */
export function RecipeTable({ recipes, canEdit, onEdit }: RecipeTableProps) {
  return (
    <div
      className="ncg-card overflow-x-auto"
      style={{
        padding: "var(--space-xl)",
        border: "1px solid var(--color-border)",
        borderRadius: "var(--radius-card)",
      }}
    >
      <table className="w-full text-left text-sm">
        <thead>
          <tr
            className="border-b"
            style={{ borderColor: "var(--color-border)", color: "var(--color-text-muted)" }}
          >
            <th className="p-2">Chi nhánh</th>
            <th className="p-2">Sản phẩm</th>
            <th className="p-2">Tên định mức</th>
            <th className="p-2 text-right">Số hộp chuẩn</th>
            <th className="p-2">Nguyên liệu / mẻ chuẩn</th>
            <th className="p-2">Trạng thái</th>
            {canEdit && <th className="p-2">Thao tác</th>}
          </tr>
        </thead>
        <tbody>
          {recipes.map((recipe) => (
            <tr
              key={recipe.id}
              className="border-b last:border-b-0"
              style={{ borderColor: "var(--color-border)" }}
            >
              <td className="p-2">{recipe.branch_name ?? `Chi nhánh #${recipe.branch_id}`}</td>
              <td className="p-2">{recipe.product_name ?? `Sản phẩm #${recipe.product_id}`}</td>
              <td className="p-2 font-medium">{recipe.name}</td>
              <td className="p-2 text-right ncg-num">{recipe.standard_output_quantity}</td>
              <td className="p-2">
                <RecipeItemsList recipe={recipe} />
              </td>
              <td className="p-2">
                <Badge
                  label={recipe.is_active ? "Đang áp dụng" : "Ngưng áp dụng"}
                  tone={recipe.is_active ? "success" : "neutral"}
                />
              </td>
              {canEdit && (
                <td className="p-2">
                  <Button size="sm" variant="secondary" onClick={() => onEdit(recipe)}>
                    Sửa
                  </Button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default RecipeTable;
