import Image from "next/image";
import { HERO_DATA, LANDING_CTA_LABEL, LANDING_IMAGES } from "@/lib/landing-data";

interface HeroSectionProps {
  onOrderClick: () => void;
  onLeadClick: () => void;
}

export function HeroSection({ onOrderClick, onLeadClick }: HeroSectionProps) {
  return (
    <>
      <section className="bg-gradient-to-br from-[#3a122a] via-[#5e2346] to-[#481935] pb-[84px] text-[#faf7f2]">
        <div className="mx-auto grid max-w-[1200px] items-center gap-[32px] px-5 pt-[44px] pb-2 lg:grid-cols-[1.15fr_0.85fr] lg:gap-[44px] lg:pt-[56px]">
          <div>
            <h1 className="text-[30px] font-extrabold leading-[1.12] tracking-[-0.02em] text-white sm:text-[40px] lg:text-[48px]">
              {HERO_DATA.h1}
            </h1>
            <p className="mt-[14px] mb-[24px] max-w-[540px] text-[17px] leading-relaxed text-[#f2e4eb]">
              {HERO_DATA.subtitle}
            </p>
            <div className="flex flex-col items-start gap-[10px]">
              <button
                type="button"
                onClick={onOrderClick}
                className="ncg-touch-target inline-flex items-center justify-center rounded-[8px] bg-[#faf7f2] px-[22px] text-[14px] font-bold tracking-[0.03em] text-[#3a122a] shadow-[0_8px_20px_rgba(0,0,0,0.18)] transition hover:bg-white"
              >
                {LANDING_CTA_LABEL}
              </button>
              <button
                type="button"
                onClick={onLeadClick}
                className="ncg-touch-target inline-flex items-center py-1 text-left text-[14px] font-semibold text-[#f7e6ef] underline hover:text-white"
              >
                {HERO_DATA.leadLinkLabel}
              </button>
            </div>
          </div>

          <div className="relative aspect-[4/3] overflow-hidden rounded-[20px] border-[3px] border-white/20 bg-[#2f0e22] shadow-[0_24px_50px_rgba(0,0,0,0.35)]">
            <Image src={LANDING_IMAGES.hero} alt={HERO_DATA.imageAlt} fill priority sizes="(max-width: 1023px) 100vw, 42vw" className="object-cover" />
          </div>
        </div>
      </section>

      <div className="relative z-[5] mx-auto -mt-[44px] max-w-[1200px] px-5">
        <div className="rounded-[18px] border border-[var(--color-border)] bg-[#f5ede0] p-[16px] shadow-[0_18px_38px_-16px_rgba(42,32,40,0.22)]">
          <div className="grid gap-[12px] sm:grid-cols-3">
            {HERO_DATA.valueStack.map((label) => (
              <div key={label} className="flex items-center justify-center gap-[10px] rounded-[12px] border border-[var(--color-border)] bg-white px-[18px] py-[16px] text-center text-[15px] font-bold text-[var(--color-primary)] shadow-[var(--shadow-card)]">
                <span className="font-black text-[var(--color-success)]" aria-hidden="true">✓</span>
                <span>{label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
