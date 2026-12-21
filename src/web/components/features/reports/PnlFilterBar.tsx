"use client";

import type { PnlExportFormat } from "@/api/reports";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import type { PnlPeriodPreset } from "@/hooks/use-pnl-report";

export interface PnlFilterBarProps {
  preset: PnlPeriodPreset;
  from: string;
  to: string;
  isLoading: boolean;
  exportingFormat: PnlExportFormat | null;
  canExport: boolean;
  onPresetChange: (preset: PnlPeriodPreset) => void;
  onFromChange: (value: string) => void;
  onToChange: (value: string) => void;
  onViewReport: () => void;
  onExport: (format: PnlExportFormat) => void;
}

const PRESETS: Array<{ value: PnlPeriodPreset; label: string }> = [
  { value: "THIS_MONTH", label: "Tháng này" },
  { value: "THIS_WEEK", label: "Tuần này" },
  { value: "CUSTOM", label: "Tùy chọn" },
];

/** Thanh chọn kỳ báo cáo + nút `[2] Xem báo cáo` & `[1] Xuất CSV/PDF` (SCR-09). */
export function PnlFilterBar({
  preset,
  from,
  to,
  isLoading,
  exportingFormat,
  canExport,
  onPresetChange,
  onFromChange,
  onToChange,
  onViewReport,
  onExport,
}: PnlFilterBarProps) {
  const exportBusy = exportingFormat !== null;

  return (
    <section
      className="ncg-card flex flex-col"
      style={{ padding: "var(--space-xl)", gap: "var(--space-lg)" }}
      aria-label="Chọn kỳ báo cáo"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p
            className="font-semibold"
            style={{ color: "var(--color-text)", fontSize: "var(--text-body)" }}
          >
            Kỳ báo cáo
          </p>
          <p style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}>
            Múi giờ Việt Nam (UTC+7) · tối đa 366 ngày.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Xuất báo cáo">
          <Button
            variant="secondary"
            size="sm"
            loading={exportingFormat === "csv"}
            loadingText="Đang xuất..."
            disabled={!canExport || (exportBusy && exportingFormat !== "csv")}
            onClick={() => onExport("csv")}
          >
            Xuất CSV
          </Button>
          <Button
            variant="secondary"
            size="sm"
            loading={exportingFormat === "pdf"}
            loadingText="Đang xuất..."
            disabled={!canExport || (exportBusy && exportingFormat !== "pdf")}
            onClick={() => onExport("pdf")}
          >
            Xuất PDF
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-4">
        <div
          className="inline-flex rounded-lg border p-1"
          style={{
            borderColor: "var(--color-border)",
            backgroundColor: "#faf7f2",
            borderRadius: "var(--radius-control)",
          }}
          role="group"
          aria-label="Chọn nhanh kỳ báo cáo"
        >
          {PRESETS.map((item) => {
            const active = preset === item.value;
            return (
              <button
                key={item.value}
                type="button"
                onClick={() => onPresetChange(item.value)}
                aria-pressed={active}
                className="ncg-touch-target rounded-md px-3 py-1.5 text-sm font-medium"
                style={{
                  backgroundColor: active ? "var(--color-bg)" : "transparent",
                  color: active ? "var(--color-primary)" : "var(--color-text-muted)",
                  border: active ? "1px solid #fdba74" : "1px solid transparent",
                  borderRadius: "6px",
                }}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="w-full sm:w-44">
          <Input
            id="pnl-from"
            label="Từ ngày"
            type="date"
            value={from}
            onChange={(event) => onFromChange(event.target.value)}
          />
        </div>
        <div className="w-full sm:w-44">
          <Input
            id="pnl-to"
            label="Đến ngày"
            type="date"
            value={to}
            onChange={(event) => onToChange(event.target.value)}
          />
        </div>

        <Button
          variant="primary"
          loading={isLoading}
          loadingText="Đang tải..."
          disabled={isLoading}
          onClick={() => {
            if (!isLoading) onViewReport();
          }}
        >
          Xem báo cáo
        </Button>
      </div>
    </section>
  );
}

export default PnlFilterBar;
