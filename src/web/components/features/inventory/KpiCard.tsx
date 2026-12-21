"use client";

export interface KpiCardProps {
  testId: string;
  title: string;
  valueLabel: string;
  accent: string;
  highlighted?: boolean;
}

/** Thẻ chỉ số KPI dùng cho hàng tóm tắt tồn kho (`SCR-04`). */
export function KpiCard({
  testId,
  title,
  valueLabel,
  accent,
  highlighted = false,
}: KpiCardProps) {
  return (
    <div
      data-testid={testId}
      className="ncg-card flex flex-col"
      style={{
        padding: "var(--space-xl)",
        gap: "var(--space-sm)",
        border: highlighted
          ? "2px solid var(--color-primary)"
          : "1px solid var(--color-border)",
        borderRadius: "var(--radius-card)",
        backgroundColor: "var(--color-bg)",
      }}
    >
      <p
        className="font-semibold uppercase tracking-wide"
        style={{
          color: "var(--color-text-muted)",
          fontSize: "var(--text-caption)",
        }}
      >
        {title}
      </p>
      <p
        className="ncg-num font-semibold"
        data-testid={`${testId}-value`}
        style={{
          color: accent,
          fontSize: "var(--text-heading-page)",
          lineHeight: 1.2,
        }}
      >
        {valueLabel}
      </p>
    </div>
  );
}

export default KpiCard;
