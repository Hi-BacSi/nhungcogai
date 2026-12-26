import { LANDING_CTA_LABEL, LOYALTY_BANNER_TEXT, PRICING_PACKAGES } from "@/lib/landing-data";

interface PricingSectionProps {
  onOrderClick: (packageId?: string) => void;
}

export function PricingSection({ onOrderClick }: PricingSectionProps) {
  return (
    <section id="bang-gia" className="mx-auto max-w-[1200px] px-4 py-10 lg:py-14">
      <h2 className="text-center text-xl font-bold leading-snug text-[var(--color-primary)] sm:text-2xl">
        CHỌN GÓI HŨ TƯƠI PHÙ HỢP CHO BẠN &amp; GIA ĐÌNH
      </h2>

      <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {PRICING_PACKAGES.map((pkg) => (
          <article
            key={pkg.id}
            className={`ncg-card flex flex-col justify-between p-5 ${pkg.featured ? "border-2 border-[var(--color-primary)]" : ""}`}
          >
            <div>
              <div className="flex flex-wrap items-center gap-2">
                {pkg.badge && (
                  <span className="rounded-full bg-[var(--color-primary)] px-2.5 py-0.5 text-xs font-semibold text-white">
                    {pkg.badge}
                  </span>
                )}
                {pkg.bonus && (
                  <span className="rounded-full bg-[#e6f2ec] px-2.5 py-0.5 text-xs font-bold text-[var(--color-success)]">
                    {pkg.bonus}
                  </span>
                )}
              </div>
              <h3 className="mt-2 text-base font-bold text-[var(--color-text)]">{pkg.name}</h3>
              <p className="ncg-num mt-2 text-2xl font-extrabold text-[var(--color-primary)]">
                {pkg.priceLabel}
                {pkg.priceUnit && <span className="ml-1 text-xs font-medium text-[var(--color-text-muted)]">{pkg.priceUnit}</span>}
              </p>
              <p className="mt-2 text-sm leading-relaxed text-[var(--color-text-muted)]">{pkg.desc}</p>
            </div>
            <button
              type="button" onClick={() => onOrderClick(pkg.id)}
              className="ncg-touch-target mt-4 inline-flex w-full items-center justify-center rounded-[var(--radius-control)] bg-[var(--color-primary)] px-3 text-xs font-bold tracking-wide text-white"
            >
              {LANDING_CTA_LABEL}
            </button>
          </article>
        ))}
      </div>

      <p className="mt-6 rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[#f5ede0] px-4 py-3 text-center text-sm font-medium text-[var(--color-primary)]">
        {LOYALTY_BANNER_TEXT}
      </p>
    </section>
  );
}
