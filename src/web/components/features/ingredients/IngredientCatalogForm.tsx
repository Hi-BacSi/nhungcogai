"use client";

import { useState, type FormEvent } from "react";

import type { IngredientItem } from "@/api/ingredients";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import type { UiActionError } from "@/lib/api-error";
import {
  normalizeIngredientCode,
  validateCatalogInput,
} from "@/components/features/ingredients/ingredient-catalog-validation";

export type CatalogActionResult = { ok: true; data: unknown } | { ok: false; error: UiActionError };

export interface IngredientCatalogFormProps {
  mode: "create" | "edit";
  initial?: IngredientItem | null;
  submitting: boolean;
  onCreate: (payload: { code: string; name: string; unit: string }) => Promise<CatalogActionResult>;
  onUpdate: (id: number, payload: { name?: string; unit?: string; is_active?: boolean }) => Promise<CatalogActionResult>;
  onSuccess: (message: string) => void;
  onCancel: () => void;
}

function CatalogFields({
  mode, code, name, unit, isActive, onCode, onName, onUnit, onActive,
}: {
  mode: "create" | "edit";
  code: string;
  name: string;
  unit: string;
  isActive: string;
  onCode: (v: string) => void;
  onName: (v: string) => void;
  onUnit: (v: string) => void;
  onActive: (v: string) => void;
}) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <Input id="cat-code" label="Mã nguyên liệu" requiredMark value={code} disabled={mode === "edit"} placeholder="VD: SUA_TUOI" onChange={(e) => onCode(e.target.value)} />
      <Input id="cat-name" label="Tên nguyên liệu" requiredMark value={name} placeholder="VD: Sữa tươi không đường" onChange={(e) => onName(e.target.value)} />
      <Input id="cat-unit" label="Đơn vị tính" requiredMark value={unit} placeholder="VD: kg, hộp, hũ" onChange={(e) => onUnit(e.target.value)} />
      {mode === "edit" && (
        <Select id="cat-active" label="Trạng thái" value={isActive} onChange={(e) => onActive(e.target.value)}>
          <option value="true">Đang dùng</option>
          <option value="false">Ngưng dùng</option>
        </Select>
      )}
    </div>
  );
}

/** Form thêm/cập nhật danh mục nguyên liệu (SCR-19, chỉ ADMIN). */
export function IngredientCatalogForm({
  mode, initial = null, submitting, onCreate, onUpdate, onSuccess, onCancel,
}: IngredientCatalogFormProps) {
  const [code, setCode] = useState(initial?.code ?? "");
  const [name, setName] = useState(initial?.name ?? "");
  const [unit, setUnit] = useState(initial?.unit ?? "");
  const [isActive, setIsActive] = useState(initial ? String(initial.is_active) : "true");
  const [error, setError] = useState<UiActionError | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const validation = validateCatalogInput(mode, { code, name, unit });
    if (validation) {
      setError(validation);
      return;
    }
    let outcome: CatalogActionResult;
    if (mode === "create") {
      outcome = await onCreate({ code: normalizeIngredientCode(code), name: name.trim(), unit: unit.trim() });
    } else {
      if (!initial) return;
      outcome = await onUpdate(initial.id, { name: name.trim(), unit: unit.trim(), is_active: isActive === "true" });
    }
    if (!outcome.ok) {
      setError(outcome.error);
      return;
    }
    onSuccess(mode === "create" ? "Đã thêm nguyên liệu mới vào danh mục." : "Đã cập nhật thông tin nguyên liệu.");
  }

  return (
    <form noValidate className="ncg-card flex flex-col" style={{ padding: "var(--space-lg)", gap: "var(--space-lg)", border: "1px solid var(--color-border)", borderRadius: "var(--radius-card)", backgroundColor: "var(--color-bg)" }} onSubmit={handleSubmit}>
      <h3 className="font-semibold" style={{ color: "var(--color-text)" }}>
        {mode === "create" ? "Thêm nguyên liệu mới" : `Chỉnh sửa nguyên liệu ${initial?.code ?? ""}`}
      </h3>
      {error && <Alert variant="error" code={error.code} message={error.message} />}
      <CatalogFields mode={mode} code={code} name={name} unit={unit} isActive={isActive} onCode={setCode} onName={setName} onUnit={setUnit} onActive={setIsActive} />
      <div className="flex flex-wrap gap-3">
        <Button type="submit" variant="primary" loading={submitting} loadingText="Đang lưu...">
          {mode === "create" ? "Lưu nguyên liệu" : "Lưu thay đổi"}
        </Button>
        <Button type="button" variant="secondary" disabled={submitting} onClick={onCancel}>Hủy</Button>
      </div>
    </form>
  );
}
