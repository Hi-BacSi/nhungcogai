import Image from "next/image";
import { LANDING_CTA_LABEL, LOYALTY_BANNER_TEXT, PRICING_PACKAGES } from "@/lib/landing-data";

interface PricingSectionProps {
  onOrderClick: (packageId?: string) => void;
}

export function PricingSection({ onOrderClick }: PricingSectionProps) {
  return (
    <section id="bang-gia" className="bg-[#faf7f2] py-[44px] lg:py-[68px]">
      <div className="mx-auto max-w-[1200px] px-5">
        <div className="rounded-[24px] border border-[var(--color-border)] bg-gradient-to-b from-[#f5ede0] to-[#faf7f2] px-[20px] pt-[38px] pb-[28px] lg:px-[32px] lg:pt-[44px] lg:pb-[32px]">
          <h2 className="mb-[14px] text-center text-[24px] font-extrabold leading-[1.2] tracking-[-0.015em] text-[var(--color-primary)] sm:text-[30px] lg:text-[34px]">
            CHỌN GÓI HŨ TƯƠI PHÙ HỢP CHO BẠN &amp; GIA ĐÌNH
          </h2>
          <p className="mx-auto mb-[30px] max-w-[700px] text-center text-[16px] text-[var(--color-text-muted)]">
            4 lựa chọn tiện lợi từ ăn thử tại quầy đến trữ tủ lạnh gia đình hoặc đặt chung văn phòng.
          </p>

          <div className="grid gap-[16px] md:grid-cols-2 lg:grid-cols-4">
            {PRICING_PACKAGES.map((pkg) => (
              <article key={pkg.id} className={`flex flex-col justify-between rounded-[16px] bg-white p-[22px] ${pkg.featured ? "border-2 border-[var(--color-primary)] shadow-[0_16px_32px_-12px_rgba(94,35,70,0.28)]" : "border border-[var(--color-border)] shadow-[var(--shadow-card)]"}`}>
                <div>
                  <div className="relative mb-[14px] aspect-square w-full overflow-hidden rounded-[12px] bg-[#faf7f2]">
                    <Image src={pkg.image} alt={pkg.imageAlt} fill sizes="(max-width: 767px) 100vw, (max-width: 1023px) 50vw, 25vw" className="object-cover" />
                  </div>
                  <div className="mb-[10px] flex min-h-[24px] flex-wrap gap-[6px]">
                    {pkg.badge && <span className="rounded-[6px] bg-[var(--color-primary)] px-[9px] py-[4px] text-[11.5px] font-extrabold text-white">{pkg.badge}</span>}
                    {pkg.bonus && <span className="rounded-[6px] bg-[#eaf5ef] px-[9px] py-[4px] text-[11.5px] font-extrabold text-[var(--color-success)]">{pkg.bonus}</span>}
                  </div>
                  <h3 className="mb-[8px] text-[16px] font-extrabold text-[var(--color-text)]">{pkg.name}</h3>
                  <p className="ncg-num mb-[8px] text-[28px] font-extrabold tracking-[-0.02em] text-[var(--color-primary)]">
                    {pkg.priceLabel}
                    {pkg.priceUnit && <small className="ml-1 text-[13px] font-semibold text-[var(--color-text-muted)]">{pkg.priceUnit}</small>}
                  </p>
                  {pkg.note && <p className="mb-[8px] text-[12.5px] font-bold text-[var(--color-success)]">{pkg.note}</p>}
                  <p className="mb-[18px] text-[14px] text-[var(--color-text-muted)]">{pkg.desc}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onOrderClick(pkg.id)}
                  className="ncg-touch-target inline-flex w-full items-center justify-center rounded-[8px] bg-[var(--color-primary)] px-3 text-[14px] font-bold tracking-[0.03em] text-[#faf7f2] transition hover:bg-[#3a122a]"
                >
                  {LANDING_CTA_LABEL}
                </button>
              </article>
            ))}
          </div>

          <div className="mt-[22px] rounded-[12px] bg-[var(--color-primary)] px-[20px] py-[16px] text-center text-[15px] font-bold text-[#faf7f2]">
            {LOYALTY_BANNER_TEXT}
          </div>
        </div>
      </div>
    </section>
  );
}
