import {
  FOOTER_DATA,
  LANDING_ADDRESS,
  LANDING_PHONE_DISPLAY,
  LANDING_TEL_URL,
  LANDING_ZALO_URL,
} from "@/lib/landing-data";
import { ImagePlaceholder } from "./ImagePlaceholder";

export function LandingFooter() {
  return (
    <footer className="mt-10 border-t border-[var(--color-border)] bg-[#f5ede0]">
      <div className="mx-auto grid max-w-[1200px] gap-6 px-4 py-10 md:grid-cols-3">
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2.5">
            <img src="/logo.jpg" alt="Logo Những Cô Gái" className="h-11 w-11 rounded-full border border-[var(--color-border)] object-cover" />
            <div>
              <p className="font-script text-[26px] leading-none text-[var(--color-primary)] lg:text-[30px]">Những Cô Gái</p>
              <p className="text-[11px] font-semibold tracking-wider text-[var(--color-text-muted)]">{FOOTER_DATA.brandSub}</p>
            </div>
          </div>
          <p className="text-sm font-medium text-[var(--color-primary)]">{FOOTER_DATA.tagline}</p>
        </div>

        <div className="flex flex-col gap-1.5 text-sm">
          <p className="text-[var(--color-text-muted)]">{FOOTER_DATA.directLabel}:</p>
          <p className="font-semibold text-[var(--color-text)]">{LANDING_ADDRESS}</p>
          <p className="mt-2 text-[var(--color-text-muted)]">{FOOTER_DATA.hotlineLabel}:</p>
          <a href={LANDING_TEL_URL} className="ncg-touch-target ncg-num inline-flex items-center font-bold text-[var(--color-primary)]">
            {LANDING_PHONE_DISPLAY}
          </a>
          <a href={LANDING_ZALO_URL} target="_blank" rel="noopener noreferrer" className="ncg-touch-target inline-flex items-center font-semibold text-[var(--color-primary)] underline">
            Mở Zalo đặt hàng nhanh
          </a>
        </div>

        <div className="flex flex-col gap-3">
          <ul className="flex flex-col gap-1 text-sm text-[var(--color-text)]">
            {FOOTER_DATA.links.map((label) => (
              <li key={label}><span className="ncg-touch-target inline-flex items-center">{label}</span></li>
            ))}
          </ul>
          <div className="max-w-[140px]">
            <ImagePlaceholder title={FOOTER_DATA.qrPlaceholderTitle} ratio="square" />
          </div>
        </div>
      </div>
    </footer>
  );
}
