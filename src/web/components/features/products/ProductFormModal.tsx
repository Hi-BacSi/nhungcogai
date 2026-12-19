"use client";

import { useEffect, useState, type FormEvent } from "react";

import type {
  CreateProductPayload,
  ProductItem,
  UpdateProductPayload,
} from "@/api/products";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { mapProductApiError, type UiActionError } from "./product-error";

type ProductFormKey =
  | "name"
  | "shelf_life_days"
  | "expiring_soon_days"
  | "unit_sale_price_vnd"
  | "unit_ref_cost_vnd";

type ProductFormValues = Record<ProductFormKey, string> & {
  is_loyalty_eligible: boolean;
};

const PRODUCT_FIELDS: Array<{
  key: ProductFormKey;
  id: string;
  label: string;
  type: "text" | "number";
  requiredMark: boolean;
}> = [
  { key: "name", id: "product-name", label: "Tên sản phẩm", type: "text", requiredMark: true },
  { key: "shelf_life_days", id: "product-shelf-life", label: "Hạn sử dụng (ngày)", type: "number", requiredMark: true },
  { key: "expiring_soon_days", id: "product-expiring-soon", label: "Cảnh báo sắp hết hạn (ngày)", type: "number", requiredMark: false },
  { key: "unit_sale_price_vnd", id: "product-sale-price", label: "Giá bán lẻ/hộp (VND)", type: "number", requiredMark: true },
  { key: "unit_ref_cost_vnd", id: "product-ref-cost", label: "Giá vốn tham chiếu/hộp (VND)", type: "number", requiredMark: true },
];

function toInitialValues(product: ProductItem | null): ProductFormValues {
  if (!product) {
    return {
      name: "",
      shelf_life_days: "9",
      expiring_soon_days: "2",
      unit_sale_price_vnd: "",
      unit_ref_cost_vnd: "",
      is_loyalty_eligible: false,
    };
  }
  return {
    name: product.name,
    shelf_life_days: String(product.shelf_life_days),
    expiring_soon_days: String(product.expiring_soon_days ?? ""),
    unit_sale_price_vnd: String(product.unit_sale_price_vnd),
    unit_ref_cost_vnd: String(product.unit_ref_cost_vnd ?? ""),
    is_loyalty_eligible: Boolean(product.is_loyalty_eligible),
  };
}

function parseNumberInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === "") return null;
  return Number(trimmed);
}

function buildProductPayload(
  values: ProductFormValues,
): CreateProductPayload | UpdateProductPayload {
  const payload: Record<string, unknown> = {
    name: values.name.trim(),
    shelf_life_days: parseNumberInput(values.shelf_life_days),
    unit_sale_price_vnd: parseNumberInput(values.unit_sale_price_vnd),
    unit_ref_cost_vnd: parseNumberInput(values.unit_ref_cost_vnd),
    is_loyalty_eligible: values.is_loyalty_eligible,
  };
  if (values.expiring_soon_days.trim() !== "") {
    payload.expiring_soon_days = Number(values.expiring_soon_days);
  }
  return payload as unknown as CreateProductPayload;
}

export interface ProductFormModalProps {
  open: boolean;
  product: ProductItem | null;
  onClose: () => void;
  onSubmit: (
    payload: CreateProductPayload | UpdateProductPayload,
  ) => Promise<void>;
}

export function ProductFormModal({
  open,
  product,
  onClose,
  onSubmit,
}: ProductFormModalProps) {
  const [values, setValues] = useState<ProductFormValues>(() => toInitialValues(product));
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState<UiActionError | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setValues(toInitialValues(product));
    setFieldErrors({});
    setGeneralError(null);
  }, [open, product]);

  if (!open) return null;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setFieldErrors({});
    setGeneralError(null);
    try {
      await onSubmit(buildProductPayload(values));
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
      aria-labelledby="product-form-title"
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
          id="product-form-title"
          className="font-semibold"
          style={{ color: "var(--color-text)", fontSize: "var(--text-heading-sm)" }}
        >
          {product ? "Sửa sản phẩm" : "Thêm sản phẩm"}
        </h2>

        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="flex flex-col"
          style={{ gap: "var(--space-md)", marginTop: "var(--space-lg)" }}
        >
          {PRODUCT_FIELDS.map((field) => (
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
              id="product-loyalty-eligible"
              type="checkbox"
              checked={values.is_loyalty_eligible}
              disabled={submitting}
              onChange={(e) =>
                setValues((prev) => ({
                  ...prev,
                  is_loyalty_eligible: e.target.checked,
                }))
              }
            />
            <span>Tính hũ tích điểm cho sản phẩm này</span>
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

export default ProductFormModal;
