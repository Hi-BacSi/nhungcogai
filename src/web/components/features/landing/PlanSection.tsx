import Image from "next/image";
import { Fragment } from "react";
import { LANDING_CTA_LABEL, PLAN_DATA } from "@/lib/landing-data";

interface PlanSectionProps {
  onOrderClick: () => void;
}

export function PlanSection({ onOrderClick }: PlanSectionProps) {
  return (
    <section id="lo-trinh" className="bg-[#faf7f2] pt-[16px] pb-[48px]">
      <div className="mx-auto max-w-[1200px] px-5">
        <h2 className="text-center text-[24px] font-extrabold leading-[1.2] tracking-[-0.015em] text-[var(--color-primary)] sm:text-[30px] lg:text-[34px]">
          {PLAN_DATA.h2}
        </h2>

        <div className="mt-[24px] grid items-stretch gap-[14px] md:grid-cols-[1fr_32px_1fr_32px_1fr] md:items-center">
          {PLAN_DATA.steps.map((step, idx) => (
            <Fragment key={step.num}>
              <article className="h-full rounded-[16px] border border-[var(--color-border)] bg-white p-[24px] shadow-[var(--shadow-card)]">
                <div className="relative mb-[14px] aspect-square w-full overflow-hidden rounded-[12px] bg-[#faf7f2]">
                  <Image src={step.image} alt={step.imageAlt} fill sizes="(max-width: 767px) 100vw, 33vw" className="object-cover" />
                </div>
                <div className="ncg-num text-[40px] font-extrabold leading-none text-[var(--color-primary)]">{step.num}</div>
                <h3 className="mt-[12px] mb-[6px] text-[16px] font-extrabold text-[var(--color-text)]">{step.title}</h3>
                <p className="text-[14.5px] text-[var(--color-text-muted)]">{step.desc}</p>
              </article>
              {idx < PLAN_DATA.steps.length - 1 && (
                <div className="hidden items-center justify-center text-[26px] font-extrabold text-[var(--color-success)] md:flex" aria-hidden="true">
                  →
                </div>
              )}
            </Fragment>
          ))}
        </div>

        <div className="mt-[26px] text-center">
          <button
            type="button"
            onClick={onOrderClick}
            className="ncg-touch-target inline-flex items-center justify-center rounded-[8px] bg-[var(--color-primary)] px-[22px] text-[14px] font-bold tracking-[0.03em] text-[#faf7f2] transition hover:bg-[#3a122a]"
          >
            {LANDING_CTA_LABEL}
          </button>
        </div>
      </div>
    </section>
  );
}
