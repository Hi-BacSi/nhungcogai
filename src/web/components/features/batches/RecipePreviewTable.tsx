"use client";

import type { RecipePreviewResponse } from "@/api/batches";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Input } from "@/components/ui/Input";

function formatQty(value: number): string {
  return Number(value).toLocaleString("vi-VN", { maximumFractionDigits: 3 });
}

function buildShortageMessage(lines: RecipePreviewResponse["lines"]): string {
  const list = lines
    .map(
      (line) =>
        `${line.ingredient_name ?? `#${line.ingredient_id}`} (tồn ${formatQty(line.on_hand)}, cần ${formatQty(line.quantity)})`,
    )
    .join("; ");
  return `Tồn kho nguyên liệu không đủ để nấu mẻ này. Thiếu: ${list}. Vui lòng nhập kho bổ sung trước.`;
}

function RecipePreviewRow({
  line,
  value,
  disabled,
  onQuantityChange,
}: {
  line: RecipePreviewResponse["lines"][number];
  value: string;
  disabled: boolean;
  onQuantityChange: (ingredientId: number, value: string) => void;
}) {
  return (
    <tr style={{ borderBottom: "1px solid var(--color-border)" }}>
      <td className="py-2 pr-3 font-medium">{line.ingredient_name ?? `#${line.ingredient_id}`}</td>
      <td className="py-2 pr-3 text-right ncg-num">
        {formatQty(line.suggested_quantity ?? line.quantity)} {line.unit ?? ""}
      </td>
      <td className="py-2 pr-3">
        <Input
          id={`recipe-qty-${line.ingredient_id}`}
          label={`Lượng ${line.ingredient_name ?? line.ingredient_id}`}
          type="number"
          step="0.001"
          min="0.001"
          value={value}
          disabled={disabled}
          onChange={(event) => onQuantityChange(line.ingredient_id, event.target.value)}
        />
      </td>
      <td className="py-2 pr-3 text-right ncg-num">
        {formatQty(line.on_hand)} {line.unit ?? ""}
      </td>
      <td className="py-2">
        <Badge label={line.sufficient ? "Đủ tồn" : "Thiếu tồn"} tone={line.sufficient ? "success" : "danger"} />
      </td>
    </tr>
  );
}

function RecipePreviewHead() {
  return (
    <thead>
      <tr style={{ borderBottom: "1px solid var(--color-border)", color: "var(--color-text-muted)" }}>
        <th className="py-2 pr-3">Nguyên liệu</th>
        <th className="py-2 pr-3 text-right">Đề xuất</th>
        <th className="py-2 pr-3">Lượng dùng</th>
        <th className="py-2 pr-3 text-right">Tồn khả dụng</th>
        <th className="py-2">Trạng thái</th>
      </tr>
    </thead>
  );
}

function RecipePreviewTableBody({
  preview,
  quantities,
  disabled,
  onQuantityChange,
}: {
  preview: RecipePreviewResponse;
  quantities: Record<number, string>;
  disabled: boolean;
  onQuantityChange: (ingredientId: number, value: string) => void;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm border-collapse">
        <RecipePreviewHead />
        <tbody>
          {preview.lines.map((line) => (
            <RecipePreviewRow
              key={line.ingredient_id}
              line={line}
              value={quantities[line.ingredient_id] ?? String(line.quantity)}
              disabled={disabled}
              onQuantityChange={onQuantityChange}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Bảng nguyên liệu đề xuất theo tỷ lệ `actual_boxes / standard_output_quantity`, cho phép sửa. */
export function RecipePreviewTable({
  preview,
  loading,
  error,
  quantities,
  disabled,
  onQuantityChange,
}: {
  preview: RecipePreviewResponse | null;
  loading: boolean;
  error: { code?: string | null; message: string } | null;
  quantities: Record<number, string>;
  disabled: boolean;
  onQuantityChange: (ingredientId: number, value: string) => void;
}) {
  if (loading) return <p style={{ color: "var(--color-text-muted)" }}>Đang tính đề xuất nguyên liệu...</p>;
  if (error) return <Alert variant="error" code={error.code ?? null} message={error.message} />;
  if (!preview) return null;
  const shortages = preview.lines.filter((line) => !line.sufficient);
  return (
    <div className="flex flex-col" style={{ gap: "var(--space-md)" }}>
      <p style={{ color: "var(--color-text)", fontSize: "var(--text-body)" }}>
        Định mức <strong>{preview.recipe_name ?? `#${preview.recipe_id}`}</strong> · chuẩn{" "}
        <strong>{preview.standard_output_quantity}</strong> hũ · tỷ lệ{" "}
        <strong className="ncg-num">{preview.ratio}</strong>
      </p>
      {shortages.length > 0 && (
        <Alert variant="error" code="BIZ-024" message={buildShortageMessage(shortages)} />
      )}
      <RecipePreviewTableBody
        preview={preview}
        quantities={quantities}
        disabled={disabled}
        onQuantityChange={onQuantityChange}
      />
    </div>
  );
}

export default RecipePreviewTable;
