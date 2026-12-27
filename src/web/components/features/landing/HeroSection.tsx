import { HERO_DATA, LANDING_CTA_LABEL, LANDING_TEL_URL } from "@/lib/landing-data";
import { ImagePlaceholder } from "./ImagePlaceholder";

interface HeroSectionProps {
  onOrderClick: () => void;
  onTrialClick: () => void;
}

export function HeroSection({ onOrderClick, onTrialClick }: HeroSectionProps) {
  return (
    <section id="top" className="mx-auto max-w-[1200px] px-4 py-8 lg:py-14">
      <div className="grid items-center gap-8 lg:grid-cols-2">
        <div className="flex flex-col gap-5">
          <h1 className="text-2xl font-bold leading-tight tracking-tight text-[var(--color-primary)] sm:text-3xl lg:text-4xl">
            {HERO_DATA.h1}
          </h1>
          <p className="text-base leading-relaxed text-[var(--color-text)]">{HERO_DATA.subtitle}</p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button" onClick={onOrderClick}
              className="ncg-touch-target inline-flex items-center justify-center rounded-[var(--radius-control)] bg-[var(--color-primary)] px-6 text-sm font-bold tracking-wide text-white shadow-sm"
            >
              {LANDING_CTA_LABEL}
            </button>
            <button
              type="button" onClick={onTrialClick}
              className="ncg-touch-target inline-flex items-center justify-center rounded-[var(--radius-control)] border border-[var(--color-primary)] bg-white px-5 text-sm font-semibold text-[var(--color-primary)]"
            >
              {HERO_DATA.secondaryCta}
            </button>
          </div>
          <a href={LANDING_TEL_URL} className="ncg-touch-target inline-flex items-center text-sm text-[var(--color-text-muted)] underline">
            Hoặc gọi trực tiếp: 0911 682 786
          </a>
        </div>
        <ImagePlaceholder title={HERO_DATA.imageTitle} ratio={HERO_DATA.imageRatio} />
      </div>

      <div className="mt-8 grid gap-3 sm:grid-cols-3">
        {HERO_DATA.valueStack.map((item) => (
          <div key={item.title} className="ncg-card p-4">
            <p className="text-base font-semibold text-[var(--color-primary)]">{item.title}</p>
            <p className="mt-1 text-sm text-[var(--color-text-muted)]">{item.desc}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
