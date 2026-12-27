"use client";

import { useState } from "react";
import { EXPLANATORY_DATA } from "@/lib/landing-data";

export function ExplanatoryFaqSection() {
  const [open, setOpen] = useState(false);

  return (
    <section className="mx-auto max-w-[1200px] px-4 py-10 lg:py-14">
      <h2 className="text-xl font-bold leading-snug sm:text-2xl" style={{ color: "var(--color-primary)" }}>
        {EXPLANATORY_DATA.h2}
      </h2>
      <p className="mt-4 text-sm leading-relaxed sm:text-base" style={{ color: "var(--color-text)" }}>
        &ldquo;{EXPLANATORY_DATA.paragraph}&rdquo;
      </p>

      <div className="mt-5">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          className="ncg-touch-target inline-flex items-center rounded-[var(--radius-control)] border px-5 text-sm font-semibold"
          style={{ borderColor: "var(--color-primary)", color: "var(--color-primary)", backgroundColor: "#ffffff" }}
        >
          {open ? "Thu gọn câu hỏi" : "Đọc thêm"}
        </button>

        {open && (
          <div id="faq-list" className="mt-4 grid gap-3 md:grid-cols-2">
            {EXPLANATORY_DATA.faqs.map((item) => (
              <div key={item.q} className="ncg-card p-4">
                <h3 className="text-sm font-semibold" style={{ color: "var(--color-primary)" }}>
                  {item.q}
                </h3>
                <p className="mt-2 text-sm leading-relaxed" style={{ color: "var(--color-text-muted)" }}>
                  {item.a}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
