import Image from "next/image";
import {
  FOOTER_DATA,
  LANDING_ADDRESS_BL,
  LANDING_ADDRESS_SG,
  LANDING_IMAGES,
  LANDING_PHONE_DISPLAY,
  LANDING_TEL_URL,
  LANDING_ZALO_URL,
} from "@/lib/landing-data";

export function LandingFooter() {
  return (
    <footer className="border-t border-[var(--color-border)] bg-[#f5ede0] pt-[48px]">
      <div className="mx-auto max-w-[1200px] px-5">
        <div className="grid gap-[24px] border-b border-[var(--color-border)] pb-[32px] sm:grid-cols-[1.1fr_1.1fr_0.8fr]">
          <div>
            <div className="mb-[10px] flex items-center gap-2.5">
              <Image src={LANDING_IMAGES.logo} alt="Logo Những Cô Gái" width={46} height={46} className="h-[46px] w-[46px] rounded-full border border-[var(--color-border)] object-cover" />
              <div>
                <p className="font-script text-[28px] leading-none text-[var(--color-primary)]">Những Cô Gái</p>
                <p className="mt-0.5 text-[10px] font-extrabold tracking-[0.14em] text-[var(--color-text-muted)]">{FOOTER_DATA.brandSub}</p>
              </div>
            </div>
            <p className="text-[14.5px] font-bold text-[var(--color-primary)]">{FOOTER_DATA.tagline}</p>
          </div>
          <div className="text-[14px]">
            <p className="mb-[6px] text-[12px] font-extrabold uppercase tracking-[0.1em] text-[var(--color-text-muted)]">{FOOTER_DATA.directLabel}</p>
            <p className="mb-[6px]"><strong>TPHCM:</strong> {LANDING_ADDRESS_SG}</p>
            <p className="mb-[10px]"><strong>Bảo Lộc:</strong> {LANDING_ADDRESS_BL}</p>
            <p className="mb-1 text-[13px] text-[var(--color-text-muted)]">{FOOTER_DATA.hotlineLabel}:</p>
            <a href={LANDING_TEL_URL} className="ncg-num ncg-touch-target inline-flex items-center text-[17px] font-extrabold text-[var(--color-primary)]">{LANDING_PHONE_DISPLAY}</a>
          </div>
          <div>
            <p className="mb-[6px] text-[12px] font-extrabold uppercase tracking-[0.1em] text-[var(--color-text-muted)]">Liên kết</p>
            <ul className="flex flex-col gap-1 text-[14px]">
              {FOOTER_DATA.links.map((item) => <li key={item.label}><a href={item.href} className="inline-flex min-h-[34px] items-center hover:text-[var(--color-primary)] hover:underline">{item.label}</a></li>)}
            </ul>
          </div>
        </div>
        <div className="grid items-center gap-[20px] pt-[24px] pb-[32px] text-[13.5px] text-[var(--color-text-muted)] sm:grid-cols-[auto_1fr_auto]">
          <div className="flex aspect-square w-[128px] items-center justify-center rounded-[14px] border-[1.5px] border-dashed border-[var(--color-primary)] bg-white p-[10px] text-center text-[12px] font-bold text-[var(--color-primary)]">{FOOTER_DATA.qrLabel}</div>
          <div>
            <p className="mb-[6px]">{FOOTER_DATA.disclaimer}</p>
            <a href={LANDING_ZALO_URL} target="_blank" rel="noopener noreferrer" className="font-bold text-[var(--color-primary)] underline">Mở Zalo đặt hàng nhanh</a>
          </div>
          <p className="text-[13px]">© 2026 Những Cô Gái<br />TPHCM &amp; Bảo Lộc</p>
        </div>
      </div>
    </footer>
  );
}
