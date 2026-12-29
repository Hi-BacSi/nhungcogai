"use client";

import { useState, type FormEvent } from "react";
import { DELIVERY_METHODS, LANDING_TEL_URL, PRICING_PACKAGES } from "@/lib/landing-data";
import { validateOrderField, validateOrderForm, type LandingDeliveryMethod, type LandingOrderErrors, type LandingOrderValues } from "@/lib/landing-zalo";

interface ZaloOrderFormProps { defaultPackageId?: string; idPrefix: string; submitting: boolean; onSubmitOrder: (values: LandingOrderValues, website: string) => Promise<void> | void; }
const INPUT = "min-h-[44px] w-full rounded-[10px] border border-[var(--color-border)] bg-white px-3 text-[16px] text-[var(--color-text)]";
const ERR = "mt-1 text-[12.5px] font-semibold text-[var(--color-error)]";

export function ZaloOrderForm({ defaultPackageId = "combo-10", idPrefix, submitting, onSubmitOrder }: ZaloOrderFormProps) {
  const [values, setValues] = useState<LandingOrderValues>({ packageId: defaultPackageId, deliveryMethod: "delivery", name: "", phone: "", address: "" });
  const [website, setWebsite] = useState("");
  const [errors, setErrors] = useState<LandingOrderErrors>({});
  const update = (field: keyof LandingOrderValues, val: string) => {
    const next = { ...values, [field]: val } as LandingOrderValues; setValues(next);
    if (field !== "deliveryMethod" && errors[field]) setErrors((p) => ({ ...p, [field]: validateOrderField(field, next) }));
    if (field === "deliveryMethod" && val !== "delivery") setErrors((p) => ({ ...p, address: undefined }));
  };
  const onBlur = (field: "name" | "phone" | "address") => setErrors((p) => ({ ...p, [field]: validateOrderField(field, values) }));
  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); if (submitting) return;
    const errs = validateOrderForm(values); setErrors(errs);
    if (Object.keys(errs).length > 0) return;
    await onSubmitOrder(values, website);
  };
  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-3">
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" value={website} onChange={(e) => setWebsite(e.target.value)} className="sr-only" />
      <div><label htmlFor={`${idPrefix}-pkg`} className="mb-1 block text-[13.5px] font-bold">Chọn gói</label>
        <select id={`${idPrefix}-pkg`} value={values.packageId} onChange={(e) => update("packageId", e.target.value)} className={INPUT}>
          {PRICING_PACKAGES.map((p) => <option key={p.id} value={p.id}>{p.name}{p.note ? ` (${p.note})` : ""} — {p.priceLabel}{p.priceUnit ? ` ${p.priceUnit}` : ""}</option>)}
        </select>
      </div>
      <div><label htmlFor={`${idPrefix}-method`} className="mb-1 block text-[13.5px] font-bold">Hình thức nhận hàng</label>
        <select id={`${idPrefix}-method`} value={values.deliveryMethod} onChange={(e) => update("deliveryMethod", e.target.value as LandingDeliveryMethod)} className={INPUT}>
          {DELIVERY_METHODS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
        </select>
      </div>
      <div><label htmlFor={`${idPrefix}-name`} className="mb-1 block text-[13.5px] font-bold">Tên của bạn</label>
        <input id={`${idPrefix}-name`} type="text" value={values.name} onChange={(e) => update("name", e.target.value)} onBlur={() => onBlur("name")} placeholder="Ví dụ: Minh Anh" className={INPUT} />
        {errors.name && <p role="alert" className={ERR}>{errors.name}</p>}</div>
      <div><label htmlFor={`${idPrefix}-phone`} className="mb-1 block text-[13.5px] font-bold">Số điện thoại / Zalo</label>
        <input id={`${idPrefix}-phone`} type="tel" inputMode="tel" value={values.phone} onChange={(e) => update("phone", e.target.value)} onBlur={() => onBlur("phone")} placeholder="Ví dụ: 0912345678" className={INPUT} />
        {errors.phone && <p role="alert" className={ERR}>{errors.phone}</p>}</div>
      {values.deliveryMethod === "delivery" && (
        <div><label htmlFor={`${idPrefix}-address`} className="mb-1 block text-[13.5px] font-bold">Địa chỉ giao hàng</label>
          <input id={`${idPrefix}-address`} type="text" value={values.address} onChange={(e) => update("address", e.target.value)} onBlur={() => onBlur("address")} placeholder="Số nhà, đường, phường, quận" className={INPUT} />
          {errors.address && <p role="alert" className={ERR}>{errors.address}</p>}</div>
      )}
      <div className="flex flex-wrap gap-[8px] pt-1">
        <button type="submit" disabled={submitting} className="ncg-touch-target flex-1 rounded-[8px] bg-[var(--color-primary)] px-4 text-[14px] font-bold text-[#faf7f2] disabled:opacity-60">{submitting ? "Đang gửi đơn..." : "Gửi đơn đặt hàng"}</button>
        <a href={LANDING_TEL_URL} className="ncg-touch-target inline-flex items-center rounded-[8px] border-[1.5px] border-[var(--color-primary)] bg-white px-4 text-[14px] font-bold text-[var(--color-primary)]">Gọi 0911 682 786</a>
      </div>
    </form>
  );
}
