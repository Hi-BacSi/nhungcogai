import { LANDING_CTA_LABEL, LANDING_TEL_URL } from "@/lib/landing-data";

interface MobileStickyBarProps {
  onOrderClick: () => void;
}

export function MobileStickyBar({ onOrderClick }: MobileStickyBarProps) {
  return (
    <div
      className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-[8px] border-t px-3 py-2 md:hidden"
      style={{
        backgroundColor: "rgba(250, 247, 242, 0.98)",
        borderColor: "var(--color-border)",
      }}
    >
      <a
        href={LANDING_TEL_URL}
        className="ncg-touch-target inline-flex flex-1 items-center justify-center rounded-[var(--radius-control)] border text-sm font-semibold"
        style={{
          borderColor: "var(--color-primary)",
          color: "var(--color-primary)",
          backgroundColor: "#ffffff",
        }}
      >
        Gọi 0911 682 786
      </a>
      <button
        type="button"
        onClick={onOrderClick}
        className="ncg-touch-target inline-flex flex-[1.3] items-center justify-center rounded-[var(--radius-control)] px-3 text-xs font-bold tracking-wide text-white"
        style={{ backgroundColor: "var(--color-primary)" }}
      >
        {LANDING_CTA_LABEL}
      </button>
    </div>
  );
}
