import Image from "next/image";
import { GUIDE_DATA, LANDING_IMAGES } from "@/lib/landing-data";

export function GuideSection() {
  return (
    <section id="cam-ket-3-khong" className="bg-white py-[68px]">
      <div className="mx-auto max-w-[1200px] px-5">
        <h2 className="mb-[14px] text-[24px] font-extrabold leading-[1.2] tracking-[-0.015em] text-[var(--color-primary)] sm:text-[30px] lg:text-[34px]">
          {GUIDE_DATA.h2}
        </h2>
        <p className="mb-[26px] max-w-[740px] text-[16px] text-[var(--color-text-muted)]">
          &ldquo;{GUIDE_DATA.empathy}&rdquo;
        </p>

        <div className="grid items-center gap-[24px] md:grid-cols-2">
          <div className="relative aspect-[4/3] overflow-hidden rounded-[20px] border border-[var(--color-border)] bg-[#f5ede0] shadow-[var(--shadow-card)]">
            <Image src={LANDING_IMAGES.trust} alt={GUIDE_DATA.imageAlt} fill sizes="(max-width: 767px) 100vw, 50vw" className="object-cover" />
          </div>
          <div>
            <div className="mb-[12px] grid gap-[12px] sm:grid-cols-3">
              {GUIDE_DATA.commitments.map((item) => (
                <div key={item.num} className="rounded-[14px] border-[1.5px] border-[var(--color-success)] bg-white p-[18px] shadow-[var(--shadow-card)]">
                  <div className="ncg-num text-[26px] font-extrabold leading-none text-[var(--color-success)]">{item.num}</div>
                  <div className="mt-[8px] text-[15px] font-extrabold text-[var(--color-primary)]">{item.text}</div>
                </div>
              ))}
            </div>
            <p className="text-[13.5px] text-[var(--color-text-muted)]">{GUIDE_DATA.commitmentNote}</p>
          </div>
        </div>

        <div className="mt-[26px] grid gap-[18px] md:grid-cols-2">
          {GUIDE_DATA.testimonials.map((item) => (
            <blockquote key={item.author} className="rounded-[16px] border border-[var(--color-border)] bg-white p-[24px] shadow-[var(--shadow-card)]">
              <div className="mb-[8px] text-[14px] tracking-[2px] text-[#d99b26]" aria-label="5 sao">★★★★★</div>
              <p className="text-[15px] italic text-[var(--color-text)]">&ldquo;{item.quote}&rdquo;</p>
              <footer className="mt-[10px] text-[13px] font-bold text-[var(--color-primary)]">— {item.author}</footer>
            </blockquote>
          ))}
        </div>
      </div>
    </section>
  );
}
