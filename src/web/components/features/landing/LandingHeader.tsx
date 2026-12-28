import Image from "next/image";
import { LANDING_CTA_LABEL, LANDING_IMAGES } from "@/lib/landing-data";

interface LandingHeaderProps {
  onOrderClick: () => void;
}

export function LandingHeader({ onOrderClick }: LandingHeaderProps) {
  return (
    <header className="border-b border-[var(--color-border)] bg-white">
      <div className="mx-auto flex min-h-[76px] max-w-[1200px] items-center justify-between gap-[16px] px-5">
        <a
          href="#top"
          className="ncg-touch-target flex items-center gap-2.5"
          aria-label="Sữa Chua Nếp Cẩm Những Cô Gái"
        >
          <Image
            src={LANDING_IMAGES.logo}
            alt="Logo Những Cô Gái"
            width={46}
            height={46}
            className="h-[46px] w-[46px] shrink-0 rounded-full border border-[var(--color-border)] object-cover"
          />
          <span className="flex flex-col">
            <span className="font-script text-[26px] font-normal leading-none text-[var(--color-primary)] sm:text-[30px]">
              Những Cô Gái
            </span>
            <span className="mt-0.5 text-[10px] font-extrabold tracking-[0.14em] text-[var(--color-text-muted)]">
              SỮA CHUA NẾP CẨM
            </span>
          </span>
        </a>

        <button
          type="button"
          onClick={onOrderClick}
          className="ncg-touch-target inline-flex items-center justify-center rounded-[8px] bg-[var(--color-primary)] px-5 text-[14px] font-bold tracking-[0.03em] text-[#faf7f2] transition hover:bg-[#3a122a]"
        >
          {LANDING_CTA_LABEL}
        </button>
      </div>
    </header>
  );
}
