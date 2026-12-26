import { GUIDE_DATA } from "@/lib/landing-data";

export function GuideSection() {
  return (
    <section
      id="cam-ket-3-khong"
      className="py-10 lg:py-14"
      style={{ backgroundColor: "#f5ede0" }}
    >
      <div className="mx-auto max-w-[1200px] px-4">
        <h2
          className="text-xl font-bold leading-snug sm:text-2xl"
          style={{ color: "var(--color-primary)" }}
        >
          {GUIDE_DATA.h2}
        </h2>
        <p className="mt-3 text-sm leading-relaxed sm:text-base" style={{ color: "var(--color-text)" }}>
          &ldquo;{GUIDE_DATA.empathy}&rdquo;
        </p>

        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          {GUIDE_DATA.commitments.map((item) => (
            <div
              key={item}
              className="ncg-card flex items-center justify-center p-4 text-center"
              style={{ borderColor: "var(--color-success)" }}
            >
              <span className="text-sm font-bold" style={{ color: "var(--color-success)" }}>
                {item}
              </span>
            </div>
          ))}
        </div>
        <p className="mt-3 text-center text-xs" style={{ color: "var(--color-text-muted)" }}>
          {GUIDE_DATA.commitmentNote}
        </p>

        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {GUIDE_DATA.testimonials.map((item) => (
            <blockquote key={item.author} className="ncg-card p-5">
              <p className="text-sm italic leading-relaxed" style={{ color: "var(--color-text)" }}>
                &ldquo;{item.quote}&rdquo;
              </p>
              <footer className="mt-3 text-xs font-semibold" style={{ color: "var(--color-primary)" }}>
                — {item.author}
              </footer>
            </blockquote>
          ))}
        </div>
      </div>
    </section>
  );
}
