"use client";

import { useState, type FormEvent } from "react";
import { LANDING_ZALO_URL, VIDEO_LEAD_DATA } from "@/lib/landing-data";
import { buildZaloLeadMessage, copyTextSafely, openZaloSafely, validateLeadForm, validateNameField, validatePhoneField, type LandingLeadErrors, type LandingLeadValues } from "@/lib/landing-zalo";

interface ZaloLeadFormProps {
  idPrefix: string;
  onSubmitted: (message: string, copied: boolean) => void;
}

const INPUT = "min-h-[44px] w-full rounded-[10px] border border-[var(--color-border)] bg-white px-3 text-[16px] text-[var(--color-text)]";
const ERR = "mt-1 text-[12.5px] font-semibold text-[var(--color-error)]";

export function ZaloLeadForm({ idPrefix, onSubmitted }: ZaloLeadFormProps) {
  const [values, setValues] = useState<LandingLeadValues>({ name: "", phone: "" });
  const [errors, setErrors] = useState<LandingLeadErrors>({});

  const check = (field: keyof LandingLeadValues, v: string) =>
    field === "name" ? validateNameField(v) : validatePhoneField(v);

  const handleChange = (field: keyof LandingLeadValues, val: string) => {
    setValues((p) => ({ ...p, [field]: val }));
    if (errors[field]) setErrors((p) => ({ ...p, [field]: check(field, val) }));
  };

  const handleBlur = (field: keyof LandingLeadValues) =>
    setErrors((p) => ({ ...p, [field]: check(field, values[field]) }));

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const errs = validateLeadForm(values);
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;
    const msg = buildZaloLeadMessage(values);
    openZaloSafely(LANDING_ZALO_URL);
    onSubmitted(msg, await copyTextSafely(msg));
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3">
      <div>
        <label htmlFor={`${idPrefix}-name`} className="mb-1 block text-[13.5px] font-bold">Tên của bạn</label>
        <input id={`${idPrefix}-name`} type="text" value={values.name} onChange={(e) => handleChange("name", e.target.value)} onBlur={() => handleBlur("name")} placeholder="Ví dụ: Minh Anh" className={INPUT} />
        {errors.name && <p role="alert" className={ERR}>{errors.name}</p>}
      </div>
      <div>
        <label htmlFor={`${idPrefix}-phone`} className="mb-1 block text-[13.5px] font-bold">Số điện thoại / Zalo của bạn</label>
        <input id={`${idPrefix}-phone`} type="tel" inputMode="tel" value={values.phone} onChange={(e) => handleChange("phone", e.target.value)} onBlur={() => handleBlur("phone")} placeholder="Ví dụ: 0912345678" className={INPUT} />
        {errors.phone && <p role="alert" className={ERR}>{errors.phone}</p>}
      </div>
      <button type="submit" className="ncg-touch-target w-full rounded-[8px] bg-[var(--color-primary)] px-4 text-[14px] font-bold tracking-[0.03em] text-[#faf7f2] transition hover:bg-[#3a122a]">
        {VIDEO_LEAD_DATA.leadButtonLabel}
      </button>
    </form>
  );
}
