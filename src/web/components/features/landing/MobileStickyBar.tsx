import { LANDING_CTA_LABEL, LANDING_TEL_URL } from "@/lib/landing-data";

interface MobileStickyBarProps {
  onOrderClick: () => void;
}

export function MobileStickyBar({ onOrderClick }: MobileStickyBarProps) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-[8px] border-t border-[var(--color-border)] bg-[#faf7f2]/97 px-[14px] py-[10px] md:hidden">
      <a
        href={LANDING_TEL_URL}
        className="ncg-touch-target inline-flex flex-1 items-center justify-center rounded-[8px] border-[1.5px] border-[var(--color-primary)] bg-white px-[10px] text-[13px] font-bold text-[var(--color-primary)]"
      >
        Gọi 0911 682 786
      </a>
      <button
        type="button"
        onClick={onOrderClick}
        className="ncg-touch-target inline-flex flex-1 items-center justify-center rounded-[8px] bg-[var(--color-primary)] px-[10px] text-[12px] font-bold tracking-[0.03em] text-[#faf7f2]"
      >
        {LANDING_CTA_LABEL}
      </button>
    </div>
  );
}
