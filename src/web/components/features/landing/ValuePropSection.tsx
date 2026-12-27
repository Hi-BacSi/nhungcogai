import { LANDING_CTA_LABEL, VALUE_PROP_DATA } from "@/lib/landing-data";
import { ImagePlaceholder } from "./ImagePlaceholder";

interface ValuePropSectionProps {
  onOrderClick: () => void;
}

export function ValuePropSection({ onOrderClick }: ValuePropSectionProps) {
  return (
    <section className="mx-auto max-w-[1200px] px-4 py-10 lg:py-14">
      <h2
        className="text-xl font-bold leading-snug sm:text-2xl"
        style={{ color: "var(--color-primary)" }}
      >
        {VALUE_PROP_DATA.h2}
      </h2>

      <div className="mt-6 grid items-center gap-6 lg:grid-cols-2">
        <ImagePlaceholder title={VALUE_PROP_DATA.imageTitle} ratio="4/3" />

        <div className="flex flex-col gap-3">
          {VALUE_PROP_DATA.benefits.map((item) => (
            <div key={item.title} className="ncg-card p-4">
              <h3 className="text-base font-semibold" style={{ color: "var(--color-primary)" }}>
                {item.title}:
              </h3>
              <p className="mt-1 text-sm leading-relaxed" style={{ color: "var(--color-text)" }}>
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-6 flex flex-col items-start gap-4">
        <p className="text-sm font-medium italic" style={{ color: "var(--color-text-muted)" }}>
          {VALUE_PROP_DATA.closing}
        </p>
        <button
          type="button"
          onClick={onOrderClick}
          className="ncg-touch-target inline-flex items-center justify-center rounded-[var(--radius-control)] px-6 text-sm font-bold tracking-wide text-white"
          style={{ backgroundColor: "var(--color-primary)" }}
        >
          {LANDING_CTA_LABEL}
        </button>
      </div>
    </section>
  );
}
