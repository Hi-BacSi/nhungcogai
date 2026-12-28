"use client";

import { useState } from "react";
import { EXPLANATORY_DATA } from "@/lib/landing-data";
import { LandingSpecsTable } from "./LandingSpecsTable";

export function ExplanatoryFaqSection() {
  const [open, setOpen] = useState(false);

  return (
    <section id="faq" className="bg-[#f5ede0] py-[48px]">
      <div className="mx-auto max-w-[880px] px-5">
        <h2 className="mb-[14px] text-[24px] font-extrabold leading-[1.2] tracking-[-0.015em] text-[var(--color-primary)] sm:text-[30px] lg:text-[34px]">
          {EXPLANATORY_DATA.h2}
        </h2>
        <p className="mb-[20px] text-[15.5px] leading-relaxed text-[var(--color-text)]">
          &ldquo;{EXPLANATORY_DATA.paragraph}&rdquo;
        </p>

        <LandingSpecsTable />

        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          aria-controls="faq-list"
          className="ncg-touch-target inline-flex items-center justify-center rounded-[8px] border-[1.5px] border-[var(--color-primary)] bg-white px-[22px] text-[14px] font-bold text-[var(--color-primary)] transition hover:bg-[#fcf3f8]"
        >
          {open ? "Thu gọn câu hỏi" : "Đọc thêm"}
        </button>

        <div id="faq-list" className={open ? "mt-[18px] grid gap-[14px] sm:grid-cols-2" : "hidden"}>
          {EXPLANATORY_DATA.faqs.map((item) => (
            <div key={item.q} className="rounded-[14px] border border-[var(--color-border)] bg-white px-[18px] py-[16px]">
              <h3 className="mb-[6px] text-[14.5px] font-extrabold text-[var(--color-primary)]">{item.q}</h3>
              <p className="text-[14px] text-[var(--color-text-muted)]">{item.a}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
