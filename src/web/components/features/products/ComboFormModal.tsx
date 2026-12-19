"use client";

import { useEffect, useState, type FormEvent } from "react";

import type {
  CreateComboPayload,
  ProductComboItem,
  ProductItem,
  UpdateComboPayload,
} from "@/api/products";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { mapProductApiError, type UiActionError } from "./product-error";

type ComboFormValues = {
  product_id: string;
  name: string;
  paid_quantity: string;
  combo_price_vnd: string;
  bonus_quantity: string;
  is_active: boolean;
};

const COMBO_FIELDS: Array<{
  key: "name" | "paid_quantity" | "combo_price_vnd" | "bonus_quantity";
  id: string;
  label: string;
  type: "text" | "number";
  requiredMark: boolean;
}> = [
  { key: "name", id: "combo-name", label: "Tên combo", type: "text", requiredMark: true },
  { key: "paid_quantity", id: "combo-paid-quantity", label: "Số hộp mua", type: "number", requiredMark: true },
  { key: "combo_price_vnd", id: "combo-price", label: "Giá bán combo (VND)", type: "number", requiredMark: true },
  { key: "bonus_quantity", id: "combo-bonus-quantity", label: "Số hộp tặng kèm", type: "number", requiredMark: true },
];

function toInitialValues(
  combo: ProductComboItem | null,
  products: ProductItem[],
  defaultProductId: number | string | null,
): ComboFormValues {
  if (combo) {
    return {
      product_id: String(combo.product_id),
      name: combo.name,
      paid_quantity: String(combo.paid_quantity),
      combo_price_vnd: String(combo.combo_price_vnd),
      bonus_quantity: String(combo.bonus_quantity),
      is_active: Boolean(combo.is_active),
    };
  }
  const fallbackProductId =
    defaultProductId !== null
      ? String(defaultProductId)
      : products.length > 0
        ? String(products[0].id)
        : "";
  return {
    product_id: fallbackProductId,
    name: "",
    paid_quantity: "5",
    combo_price_vnd: "",
    bonus_quantity: "0",
    is_active: true,
  };
}

function parseNumberInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === "") return null;
  return Number(trimmed);
}

function buildComboPayload(
  values: ComboFormValues,
  isEdit: boolean,
): CreateComboPayload | UpdateComboPayload {
  const payload: Record<string, unknown> = {
    name: values.name.trim(),
    paid_quantity: parseNumberInput(values.paid_quantity),
    combo_price_vnd: parseNumberInput(values.combo_price_vnd),
    is_active: values.is_active,
  };
  if (!isEdit || values.bonus_quantity.trim() !== "") {
    payload.bonus_quantity = parseNumberInput(values.bonus_quantity);
  }
  return payload as unknown as CreateComboPayload;
}

export interface ComboFormModalProps {
  open: boolean;
  combo: ProductComboItem | null;
  products: ProductItem[];
  defaultProductId: number | string | null;
  onClose: () => void;
  onSubmit: (
    payload: CreateComboPayload | UpdateComboPayload,
    productId: number | string,
  ) => Promise<void>;
}

export function ComboFormModal({
  open,
  combo,
  products,
  defaultProductId,
  onClose,
  onSubmit,
}: ComboFormModalProps) {
  const [values, setValues] = useState<ComboFormValues>(() =>
    toInitialValues(combo, products, defaultProductId),
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState<UiActionError | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setValues(toInitialValues(combo, products, defaultProductId));
    setFieldErrors({});
    setGeneralError(null);
  }, [open, combo, products, defaultProductId]);

  if (!open) return null;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setFieldErrors({});
    setGeneralError(null);
    try {
      await onSubmit(buildComboPayload(values, Boolean(combo)), values.product_id);
      onClose();
    } catch (err) {
      const mapped = mapProductApiError(err);
      setFieldErrors(mapped.fieldErrors);
      setGeneralError(mapped.general);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="combo-form-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: "rgb(42 32 40 / 0.45)" }}
    >
      <div
        className="w-full max-w-lg"
        style={{
          backgroundColor: "var(--color-bg)",
          border: "1px solid var(--color-border)",
          borderRadius: "var(--radius-card)",
          boxShadow: "var(--shadow-modal)",
          padding: "var(--space-xl)",
        }}
      >
        <h2
          id="combo-form-title"
          className="font-semibold"
          style={{ color: "var(--color-text)", fontSize: "var(--text-heading-sm)" }}
        >
          {combo ? "Sửa cấu hình Combo" : "Thêm cấu hình Combo"}
        </h2>

        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="flex flex-col"
          style={{ gap: "var(--space-md)", marginTop: "var(--space-lg)" }}
        >
          <div className="flex flex-col" style={{ gap: "var(--space-sm)" }}>
            <label
              htmlFor="combo-product-id"
              className="font-medium"
              style={{ color: "var(--color-text)", fontSize: "var(--text-body)" }}
            >
              Sản phẩm
              <span style={{ color: "var(--color-error)" }}> *</span>
            </label>
            <select
              id="combo-product-id"
              className="ncg-touch-target w-full px-3"
              disabled={submitting || Boolean(combo)}
              value={values.product_id}
              onChange={(e) =>
                setValues((prev) => ({ ...prev, product_id: e.target.value }))
              }
              style={{
                borderRadius: "var(--radius-control)",
                border: "1px solid var(--color-border)",
                backgroundColor: "var(--color-bg)",
                fontSize: "16px",
              }}
            >
              {products.map((product) => (
                <option key={String(product.id)} value={String(product.id)}>
                  {product.name}
                </option>
              ))}
            </select>
          </div>

          {COMBO_FIELDS.map((field) => (
            <Input
              key={field.key}
              id={field.id}
              label={field.label}
              type={field.type}
              requiredMark={field.requiredMark}
              disabled={submitting}
              value={values[field.key]}
              error={fieldErrors[field.key] ?? null}
              onChange={(e) =>
                setValues((prev) => ({ ...prev, [field.key]: e.target.value }))
              }
            />
          ))}

          <label className="flex items-center gap-2" style={{ fontSize: "var(--text-body)" }}>
            <input
              id="combo-is-active"
              type="checkbox"
              checked={values.is_active}
              disabled={submitting}
              onChange={(e) =>
                setValues((prev) => ({ ...prev, is_active: e.target.checked }))
              }
            />
            <span>Đang mở bán combo này</span>
          </label>

          {generalError && (
            <Alert
              variant="error"
              code={generalError.code}
              message={generalError.message}
            />
          )}

          <div className="flex flex-wrap justify-end" style={{ gap: "var(--space-md)" }}>
            <Button
              type="button"
              variant="secondary"
              disabled={submitting}
              onClick={onClose}
            >
              Hủy
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={submitting}
              loadingText="Đang lưu..."
            >
              Lưu cấu hình
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default ComboFormModal;
