"use client";

import { useState, type FormEvent } from "react";
import { LANDING_TEL_URL, LANDING_ZALO_URL, PRICING_PACKAGES } from "@/lib/landing-data";
import { buildZaloOrderMessage, copyTextSafely, openZaloSafely, validateOrderField, validateOrderForm, type LandingOrderErrors, type LandingOrderMode, type LandingOrderValues } from "@/lib/landing-zalo";

interface ZaloOrderFormProps { mode: LandingOrderMode; defaultPackageId?: string; submitLabel: string; idPrefix: string; onSubmitted: (message: string, copied: boolean) => void; }
const FIELDS = [
  { key: "name", label: "Tên của bạn", type: "text", ph: "Ví dụ: Minh Anh" },
  { key: "phone", label: "Số Zalo / Số điện thoại", type: "tel", ph: "Ví dụ: 0912345678" },
  { key: "address", label: "Địa chỉ giao hàng", type: "text", ph: "Số nhà, đường, phường, quận" },
] as const;
const INPUT = "min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--color-border)] bg-white px-3 text-[16px] text-[var(--color-text)]";
const ERR = "mt-1 text-xs font-medium text-[var(--color-error)]";

export function ZaloOrderForm({ mode, defaultPackageId = "combo-10", submitLabel, idPrefix, onSubmitted }: ZaloOrderFormProps) {
  const [values, setValues] = useState<LandingOrderValues>({ packageId: defaultPackageId, name: "", phone: "", address: "" });
  const [errors, setErrors] = useState<LandingOrderErrors>({});
  const handleChange = (field: keyof LandingOrderValues, val: string) => {
    const next = { ...values, [field]: val };
    setValues(next);
    if (errors[field]) setErrors((p) => ({ ...p, [field]: validateOrderField(field, next, mode) }));
  };
  const handleBlur = (field: keyof LandingOrderValues) => {
    setErrors((p) => ({ ...p, [field]: validateOrderField(field, values, mode) }));
  };
  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const errs = validateOrderForm(values, mode);
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;
    const msg = buildZaloOrderMessage(values, mode);
    openZaloSafely(LANDING_ZALO_URL);
    onSubmitted(msg, await copyTextSafely(msg));
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3">
      {mode === "order" && (
        <div>
          <label htmlFor={`${idPrefix}-pkg`} className="mb-1 block text-sm font-semibold">Chọn gói</label>
          <select id={`${idPrefix}-pkg`} value={values.packageId} onChange={(e) => handleChange("packageId", e.target.value)} className={INPUT}>
            {PRICING_PACKAGES.map((pkg) => <option key={pkg.id} value={pkg.id}>{pkg.name} — {pkg.priceLabel}{pkg.priceUnit ? ` ${pkg.priceUnit}` : ""}</option>)}
          </select>
        </div>
      )}
      {FIELDS.map((f) => (
        <div key={f.key}>
          <label htmlFor={`${idPrefix}-${f.key}`} className="mb-1 block text-sm font-semibold">{f.label}</label>
          <input id={`${idPrefix}-${f.key}`} type={f.type} inputMode={f.key === "phone" ? "tel" : undefined} value={values[f.key]} onChange={(e) => handleChange(f.key, e.target.value)} onBlur={() => handleBlur(f.key)} placeholder={f.ph} className={INPUT} />
          {errors[f.key] && <p role="alert" className={ERR}>{errors[f.key]}</p>}
        </div>
      ))}
      <div className="flex flex-wrap gap-[8px] pt-1">
        <button type="submit" className="ncg-touch-target flex-1 rounded-[var(--radius-control)] bg-[var(--color-primary)] px-4 text-sm font-bold text-white">{submitLabel}</button>
        <a href={LANDING_TEL_URL} className="ncg-touch-target inline-flex items-center rounded-[var(--radius-control)] border border-[var(--color-primary)] bg-white px-4 text-sm font-semibold text-[var(--color-primary)]">Gọi 0911 682 786</a>
      </div>
    </form>
  );
}
