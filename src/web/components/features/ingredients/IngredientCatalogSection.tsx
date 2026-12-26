"use client";

import { useState } from "react";

import type { IngredientItem } from "@/api/ingredients";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  IngredientCatalogForm,
  type CatalogActionResult,
} from "@/components/features/ingredients/IngredientCatalogForm";

export interface IngredientCatalogSectionProps {
  ingredients: IngredientItem[];
  submitting: boolean;
  onCreate: (payload: { code: string; name: string; unit: string }) => Promise<CatalogActionResult>;
  onUpdate: (id: number, payload: { name?: string; unit?: string; is_active?: boolean }) => Promise<CatalogActionResult>;
  onSuccess: (message: string) => void;
}

type CatalogFormState = { type: "create" } | { type: "edit"; item: IngredientItem } | null;

function IngredientCatalogTable({
  ingredients,
  onEdit,
}: {
  ingredients: IngredientItem[];
  onEdit: (item: IngredientItem) => void;
}) {
  if (ingredients.length === 0) {
    return (
      <p style={{ color: "var(--color-text-muted)", fontSize: "var(--text-body)" }}>
        Chưa có nguyên liệu nào. Bấm «+ Thêm nguyên liệu» để tạo nguyên liệu đầu tiên.
      </p>
    );
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b" style={{ borderColor: "var(--color-border)", color: "var(--color-text-muted)" }}>
            <th className="p-2">Mã</th>
            <th className="p-2">Tên nguyên liệu</th>
            <th className="p-2">ĐVT</th>
            <th className="p-2">Trạng thái</th>
            <th className="p-2 text-right">Thao tác</th>
          </tr>
        </thead>
        <tbody>
          {ingredients.map((item) => (
            <tr key={item.id} className="border-b last:border-b-0" style={{ borderColor: "var(--color-border)" }}>
              <td className="p-2 font-medium">{item.code}</td>
              <td className="p-2">{item.name}</td>
              <td className="p-2">{item.unit}</td>
              <td className="p-2">
                <Badge label={item.is_active ? "Đang dùng" : "Ngưng dùng"} tone={item.is_active ? "success" : "neutral"} />
              </td>
              <td className="p-2 text-right">
                <Button size="sm" variant="secondary" onClick={() => onEdit(item)}>Sửa</Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Khối Danh mục nguyên liệu trong SCR-19 (chỉ hiển thị cho ADMIN). */
export function IngredientCatalogSection({
  ingredients, submitting, onCreate, onUpdate, onSuccess,
}: IngredientCatalogSectionProps) {
  const [formState, setFormState] = useState<CatalogFormState>(null);

  const handleSuccess = (message: string) => {
    setFormState(null);
    onSuccess(message);
  };

  return (
    <section className="ncg-card flex flex-col" style={{ padding: "var(--space-xl)", gap: "var(--space-lg)", border: "1px solid var(--color-border)", borderRadius: "var(--radius-card)" }}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold" style={{ color: "var(--color-text)" }}>Danh mục nguyên liệu</h2>
          <p style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}>
            Thêm mới, chỉnh sửa tên, đơn vị tính hoặc ngưng sử dụng nguyên liệu dùng chung toàn hệ thống.
          </p>
        </div>
        <Button type="button" variant="primary" onClick={() => setFormState({ type: "create" })}>
          + Thêm nguyên liệu
        </Button>
      </div>
      {formState && (
        <IngredientCatalogForm
          key={formState.type === "edit" ? formState.item.id : "create"}
          mode={formState.type}
          initial={formState.type === "edit" ? formState.item : null}
          submitting={submitting}
          onCreate={onCreate}
          onUpdate={onUpdate}
          onSuccess={handleSuccess}
          onCancel={() => setFormState(null)}
        />
      )}
      <IngredientCatalogTable
        ingredients={ingredients}
        onEdit={(item) => setFormState({ type: "edit", item })}
      />
    </section>
  );
}
