"use client";

import type { PnlExportFormat } from "@/api/reports";
import { Button } from "@/components/ui/Button";

export interface PnlExportButtonsProps {
  exportingFormat: PnlExportFormat | null;
  canExport: boolean;
  onExport: (format: PnlExportFormat) => void;
}

/** Cụm nút xuất báo cáo CSV / PDF (`SCR-09`). */
export function PnlExportButtons({
  exportingFormat,
  canExport,
  onExport,
}: PnlExportButtonsProps) {
  const exportBusy = exportingFormat !== null;

  return (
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
  );
}

export default PnlExportButtons;
