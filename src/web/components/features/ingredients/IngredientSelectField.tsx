"use client";

import type { IngredientItem } from "@/api/ingredients";
import { Select } from "@/components/ui/Select";

export interface IngredientSelectFieldProps {
  id: string;
  value: string;
  ingredients: IngredientItem[];
  isAdmin?: boolean;
  showUnit?: boolean;
  disabled?: boolean;
  onChange: (value: string) => void;
}

/** Ô chọn nguyên liệu dùng chung kèm gợi ý tiếng Việt khi danh mục rỗng. */
export function IngredientSelectField({
  id, value, ingredients, isAdmin = false, showUnit = false, disabled = false, onChange,
}: IngredientSelectFieldProps) {
  const activeIngredients = ingredients.filter((i) => i.is_active);
  return (
    <div className="flex flex-col" style={{ gap: "var(--space-sm)" }}>
      <Select id={id} label="Nguyên liệu" requiredMark value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
        <option value="">{activeIngredients.length === 0 ? "Chưa có nguyên liệu nào" : "Chọn nguyên liệu..."}</option>
        {activeIngredients.map((i) => (
          <option key={i.id} value={String(i.id)}>{showUnit ? `${i.name} (${i.unit})` : i.name}</option>
        ))}
      </Select>
      {activeIngredients.length === 0 && (
        <p style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}>
          {isAdmin
            ? "Chưa có nguyên liệu đang dùng — hãy bấm «+ Thêm nguyên liệu» ở mục Danh mục nguyên liệu phía trên."
            : "Chưa có nguyên liệu đang dùng — vui lòng liên hệ Chủ shop (Admin) để thêm vào danh mục."}
        </p>
      )}
    </div>
  );
}
