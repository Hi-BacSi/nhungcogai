import { LANDING_CTA_LABEL, PLAN_DATA } from "@/lib/landing-data";

interface PlanSectionProps {
  onOrderClick: () => void;
}

export function PlanSection({ onOrderClick }: PlanSectionProps) {
  return (
    <section
      id="cach-dat-hang"
      className="py-10 lg:py-14"
      style={{ backgroundColor: "#f5ede0" }}
    >
      <div className="mx-auto max-w-[1200px] px-4">
        <h2 className="text-xl font-bold leading-snug sm:text-2xl" style={{ color: "var(--color-primary)" }}>
          {PLAN_DATA.h2}
        </h2>

        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {PLAN_DATA.steps.map((step) => (
            <article key={step.num} className="ncg-card p-5">
              <span
                className="ncg-num block text-4xl font-extrabold leading-none"
                style={{ color: "var(--color-primary)" }}
                aria-hidden="true"
              >
                {step.num}
              </span>
              <h3 className="mt-3 text-base font-bold" style={{ color: "var(--color-text)" }}>
                {step.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed" style={{ color: "var(--color-text-muted)" }}>
                {step.desc}
              </p>
            </article>
          ))}
        </div>

        <div className="mt-6 flex justify-center">
          <button
            type="button"
            onClick={onOrderClick}
            className="ncg-touch-target inline-flex items-center justify-center rounded-[var(--radius-control)] px-6 text-sm font-bold tracking-wide text-white"
            style={{ backgroundColor: "var(--color-primary)" }}
          >
            {LANDING_CTA_LABEL}
          </button>
        </div>
      </div>
    </section>
  );
}
