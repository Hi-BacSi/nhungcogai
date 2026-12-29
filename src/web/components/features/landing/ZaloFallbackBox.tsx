import { LANDING_TEL_URL, LANDING_ZALO_URL } from "@/lib/landing-data";

interface ZaloFallbackBoxProps {
  title?: string;
  notice?: string;
  message: string;
  copied: boolean;
  isError?: boolean;
  onCopyAgain: () => void;
}

export function ZaloFallbackBox({ title, notice, message, copied, isError = false, onCopyAgain }: ZaloFallbackBoxProps) {
  return (
    <div role={isError ? "alert" : "status"} className="mt-[14px] rounded-[10px] border border-[var(--color-border)] bg-[#faf7f2] p-[14px]">
      {title && <p className={`text-[13px] font-bold ${isError ? "text-[var(--color-error)]" : "text-[var(--color-success)]"}`}>{title}</p>}
      {notice && <p className={`${title ? "mt-1" : ""} text-[12.5px] font-medium text-[var(--color-text)]`}>{notice}</p>}
      <p className={`${title || notice ? "mt-1" : ""} text-[12px] font-semibold text-[var(--color-text-muted)]`}>
        {copied ? "Đã sao chép tin nhắn mẫu vào bộ nhớ tạm!" : "Sao chép nội dung bên dưới hoặc bấm mở Zalo / gọi trực tiếp."}
      </p>
      <pre className="my-[10px] whitespace-pre-wrap rounded-[8px] border border-[var(--color-border)] bg-white p-[10px] font-sans text-[12.5px] text-[var(--color-text)]">{message}</pre>
      <div className="flex flex-wrap gap-[8px]">
        <button type="button" onClick={onCopyAgain} className="ncg-touch-target rounded-[8px] border-[1.5px] border-[var(--color-primary)] bg-white px-[12px] text-[12px] font-bold text-[var(--color-primary)]">Sao chép lại tin nhắn</button>
        <a href={LANDING_ZALO_URL} target="_blank" rel="noopener noreferrer" className="ncg-touch-target inline-flex items-center rounded-[8px] bg-[var(--color-primary)] px-[12px] text-[12px] font-bold text-[#faf7f2]">Mở Zalo 0911 682 786</a>
        <a href={LANDING_TEL_URL} className="ncg-touch-target inline-flex items-center rounded-[8px] border border-[var(--color-border)] bg-white px-[12px] text-[12px] font-bold text-[var(--color-primary)]">Gọi 0911 682 786</a>
      </div>
    </div>
  );
}
