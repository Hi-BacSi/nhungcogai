import Image from "next/image";
import { LANDING_CTA_LABEL, LANDING_IMAGES, VALUE_PROP_DATA } from "@/lib/landing-data";

interface ValuePropSectionProps {
  onOrderClick: () => void;
}

export function ValuePropSection({ onOrderClick }: ValuePropSectionProps) {
  return (
    <section className="bg-[#f5ede0] py-[68px]">
      <div className="mx-auto grid max-w-[1200px] items-center gap-[28px] px-5 md:grid-cols-2">
        <div className="relative aspect-[4/3] overflow-hidden rounded-[20px] border border-[var(--color-border)] bg-[#f5ede0] shadow-[var(--shadow-card)]">
          <Image src={LANDING_IMAGES.value} alt={VALUE_PROP_DATA.imageAlt} fill sizes="(max-width: 767px) 100vw, 50vw" className="object-cover" />
        </div>
        <div>
          <h2 className="mb-[14px] text-[24px] font-extrabold leading-[1.2] tracking-[-0.015em] text-[var(--color-primary)] sm:text-[30px] lg:text-[34px]">
            {VALUE_PROP_DATA.h2}
          </h2>
          <div className="flex flex-col gap-[12px]">
            {VALUE_PROP_DATA.benefits.map((item) => (
              <div key={item.title} className="flex items-start gap-[12px] rounded-[14px] border border-[var(--color-border)] bg-white px-[18px] py-[16px] shadow-[var(--shadow-card)]">
                <span className="flex h-[28px] w-[28px] shrink-0 items-center justify-center rounded-full bg-[#eaf5ef] text-[14px] font-extrabold text-[var(--color-success)]" aria-hidden="true">
                  ✓
                </span>
                <p className="text-[15px] text-[var(--color-text)]">
                  <strong className="text-[var(--color-primary)]">{item.title}:</strong> {item.desc}
                </p>
              </div>
            ))}
          </div>
          <p className="mt-[18px] mb-[14px] text-[14.5px] italic text-[var(--color-text-muted)]">
            {VALUE_PROP_DATA.closing}
          </p>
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
