"use client";

import type { PnlExportFormat } from "@/api/reports";
import { PnlExportButtons } from "@/components/features/reports/PnlExportButtons";
import { PnlPresetSwitch } from "@/components/features/reports/PnlPresetSwitch";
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
        <PnlExportButtons
          exportingFormat={exportingFormat}
          canExport={canExport}
          onExport={onExport}
        />
      </div>

      <div className="flex flex-wrap items-end gap-4">
        <PnlPresetSwitch preset={preset} onPresetChange={onPresetChange} />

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
          type="button"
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
