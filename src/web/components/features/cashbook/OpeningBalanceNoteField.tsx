"use client";

export interface OpeningBalanceNoteFieldProps {
  value: string;
  disabled?: boolean;
  errorMsg?: string;
  onChange: (value: string) => void;
}

export function OpeningBalanceNoteField({ value, disabled, errorMsg, onChange }: OpeningBalanceNoteFieldProps) {
  return (
    <div className="flex flex-col" style={{ gap: "8px" }}>
      <label htmlFor="opening-balance-note" className="font-medium" style={{ color: "var(--color-text)", fontSize: "var(--text-body)" }}>
        Lý do <span aria-hidden="true" style={{ color: "var(--color-error)" }}>*</span>
      </label>
      <textarea
        id="opening-balance-note"
        rows={2}
        maxLength={500}
        value={value}
        disabled={disabled}
        placeholder="Nhập lý do lưu nhật ký đối chiếu..."
        aria-invalid={Boolean(errorMsg)}
        onChange={(e) => onChange(e.target.value)}
        className="ncg-touch-target text-[16px] w-full outline-none"
        style={{
          borderRadius: "var(--radius-control)",
          border: `1px solid ${errorMsg ? "var(--color-error)" : "var(--color-border)"}`,
          backgroundColor: "var(--color-bg)",
          color: "var(--color-text)",
          padding: "var(--space-md) var(--space-lg)",
        }}
      />
      <div className="flex justify-between text-xs text-neutral-500">
        <span>Bắt buộc ghi nhật ký đối chiếu sổ quỹ.</span>
        <span>{value.trim().length}/500 ký tự</span>
      </div>
      {errorMsg && <p role="alert" style={{ color: "var(--color-error)", fontSize: "var(--text-caption)" }}>{errorMsg}</p>}
    </div>
  );
}

export default OpeningBalanceNoteField;
