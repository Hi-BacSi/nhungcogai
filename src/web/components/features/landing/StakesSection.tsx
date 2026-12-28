import Image from "next/image";
import { STAKES_DATA } from "@/lib/landing-data";

export function StakesSection() {
  return (
    <section className="bg-white py-[68px]" aria-labelledby="stakes-heading">
      <div className="mx-auto max-w-[1200px] px-5">
        <h2
          id="stakes-heading"
          className="text-[24px] font-extrabold leading-[1.2] tracking-[-0.015em] text-[var(--color-primary)] sm:text-[30px] lg:text-[34px]"
        >
          {STAKES_DATA.h2}
        </h2>
        <p className="mt-[14px] mb-[28px] rounded-r-[8px] border-l-4 border-[var(--color-primary)] bg-gradient-to-r from-[#5e2346]/5 to-transparent py-[8px] pr-[14px] pl-[18px] text-[16.5px] italic text-[var(--color-text)]">
          &ldquo;{STAKES_DATA.oneLiner}&rdquo;
        </p>

        <div className="grid gap-[16px] sm:grid-cols-3">
          {STAKES_DATA.problems.map((item, idx) => (
            <article key={item.title} className="rounded-[16px] border border-[var(--color-border)] bg-white p-[24px] shadow-[var(--shadow-card)]">
              <div className="relative mb-[16px] aspect-square w-full overflow-hidden rounded-[12px] bg-[#faf7f2]">
                <Image src={item.image} alt={item.imageAlt} fill sizes="(max-width: 639px) 100vw, 33vw" className="object-cover" />
              </div>
              <span className="mb-[12px] inline-flex h-[34px] w-[34px] items-center justify-center rounded-full bg-[var(--color-primary)] text-[14px] font-extrabold text-white" aria-hidden="true">
                {idx + 1}
              </span>
              <h3 className="mb-[8px] text-[17px] font-extrabold text-[var(--color-text)]">{item.title}</h3>
              <p className="text-[14.5px] leading-relaxed text-[var(--color-text-muted)]">{item.desc}</p>
            </article>
          ))}
        </div>

        <p className="mx-auto mt-[26px] max-w-[860px] text-center text-[15px] font-bold text-[var(--color-error)]">
          {STAKES_DATA.consequence}
        </p>
      </div>
    </section>
  );
}
