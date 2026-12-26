import { LANDING_CTA_LABEL, LANDING_TEL_URL, NAV_LINKS } from "@/lib/landing-data";

interface LandingHeaderProps { onOrderClick: () => void; }

export function LandingHeader({ onOrderClick }: LandingHeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[var(--color-border)] bg-[#faf7f2]/95 backdrop-blur">
      <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-3 px-4 py-2.5">
        <a href="#top" className="ncg-touch-target flex items-center gap-2.5" aria-label="Những Cô Gái — Về đầu trang">
          <img
            src="/logo.jpg" alt="Logo Những Cô Gái"
            className="h-11 w-11 shrink-0 rounded-full border border-[var(--color-border)] object-cover"
          />
          <span className="flex flex-col">
            <span className="font-script text-[26px] font-normal leading-none text-[var(--color-primary)] lg:text-[30px]">
              Những Cô Gái
            </span>
            <span className="text-[11px] font-semibold tracking-wider text-[var(--color-text-muted)]">
              SỮA CHUA NẾP CẨM
            </span>
          </span>
        </a>

        <nav className="hidden items-center gap-6 md:flex" aria-label="Điều hướng chính">
          {NAV_LINKS.map((item) => (
            <a key={item.href} href={item.href} className="ncg-touch-target inline-flex items-center text-sm font-medium text-[var(--color-text)] hover:opacity-75">
              {item.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-[8px]">
          <a
            href={LANDING_TEL_URL}
            className="ncg-touch-target hidden items-center rounded-[var(--radius-control)] border border-[var(--color-border)] px-3 text-sm font-semibold text-[var(--color-primary)] sm:inline-flex"
          >
            Gọi ngay
          </a>
          <button
            type="button" onClick={onOrderClick}
            className="ncg-touch-target inline-flex items-center justify-center rounded-[var(--radius-control)] bg-[var(--color-primary)] px-4 text-xs font-bold tracking-wide text-white sm:text-sm"
          >
            {LANDING_CTA_LABEL}
          </button>
        </div>
      </div>
    </header>
  );
}
