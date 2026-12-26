import { STAKES_DATA } from "@/lib/landing-data";

export function StakesSection() {
  return (
    <section className="bg-[#f5ede0] py-10 lg:py-14" aria-labelledby="stakes-heading">
      <div className="mx-auto max-w-[1200px] px-4">
        <h2 id="stakes-heading" className="text-xl font-bold leading-snug text-[var(--color-primary)] sm:text-2xl">
          {STAKES_DATA.h2}
        </h2>
        <p className="mt-3 border-l-4 border-[var(--color-primary)] pl-4 text-base font-medium italic leading-relaxed text-[var(--color-text)]">
          &ldquo;{STAKES_DATA.oneLiner}&rdquo;
        </p>

        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {STAKES_DATA.problems.map((item, idx) => (
            <article key={item.title} className="ncg-card p-5">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[var(--color-primary)] text-sm font-bold text-white" aria-hidden="true">
                {idx + 1}
              </span>
              <h3 className="mt-3 text-base font-semibold text-[var(--color-text)]">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--color-text-muted)]">{item.desc}</p>
            </article>
          ))}
        </div>

        <p className="mt-6 text-center text-sm font-semibold text-[var(--color-error)]">
          {STAKES_DATA.consequence}
        </p>
      </div>
    </section>
  );
}
