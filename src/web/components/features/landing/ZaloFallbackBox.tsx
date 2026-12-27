import { LANDING_TEL_URL, LANDING_ZALO_URL } from "@/lib/landing-data";

interface ZaloFallbackBoxProps {
  message: string;
  copied: boolean;
  onCopyAgain: () => void;
}

export function ZaloFallbackBox({ message, copied, onCopyAgain }: ZaloFallbackBoxProps) {
  return (
    <div
      role="status"
      className="mt-4 rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[#f5ede0] p-4"
    >
      <p className="text-xs font-semibold text-[var(--color-success)]">
        {copied
          ? "Đã sao chép tin nhắn vào bộ nhớ tạm! Nếu tab Zalo chưa mở, bấm nút bên dưới hoặc sao chép tin nhắn mẫu."
          : "Trình duyệt có thể đã chặn sao chép/popup. Hãy sao chép tin nhắn bên dưới hoặc bấm mở Zalo / gọi trực tiếp."}
      </p>
      <pre className="mt-2 whitespace-pre-wrap rounded border border-[var(--color-border)] bg-white p-3 text-xs text-[var(--color-text)]">
        {message}
      </pre>
      <div className="mt-3 flex flex-wrap gap-[8px]">
        <button
          type="button"
          onClick={onCopyAgain}
          className="ncg-touch-target rounded-[var(--radius-control)] border border-[var(--color-primary)] bg-white px-3 text-xs font-semibold text-[var(--color-primary)]"
        >
          Sao chép lại tin nhắn
        </button>
        <a
          href={LANDING_ZALO_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="ncg-touch-target inline-flex items-center rounded-[var(--radius-control)] bg-[var(--color-primary)] px-3 text-xs font-bold text-white"
        >
          Mở Zalo 0911 682 786
        </a>
        <a
          href={LANDING_TEL_URL}
          className="ncg-touch-target inline-flex items-center rounded-[var(--radius-control)] border border-[var(--color-border)] bg-white px-3 text-xs font-semibold text-[var(--color-primary)]"
        >
          Gọi 0911 682 786
        </a>
      </div>
    </div>
  );
}
