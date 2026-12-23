"use client";

import { PnlBranchCards } from "@/components/features/reports/PnlBranchCards";
import { PnlBreakdownTable } from "@/components/features/reports/PnlBreakdownTable";
import { PnlFilterBar } from "@/components/features/reports/PnlFilterBar";
import { Alert } from "@/components/ui/Alert";
import { StateView } from "@/components/ui/StateView";
import { usePnlReport } from "@/hooks/use-pnl-report";
import { WARNING_COLORS } from "@/lib/constants";

/**
 * SCR-09: Báo cáo Lãi lỗ theo chi nhánh (`/bao-cao`, UC-32).
 * - Chỉ `ADMIN` & `ACCOUNTANT` (ẩn menu với 3 vai trò còn lại; chặn thật tại `src/api`).
 * - Đủ 4 UI states qua `StateView`; kỳ không giao dịch (`E3`) vẫn hiển thị 3 khối `0 đ`.
 * - Lỗi xuất báo cáo (`E6`) hiện alert riêng nhưng giữ nguyên số liệu trên màn hình.
 */
export default function PnlReportPage() {
  const {
    preset,
    from,
    to,
    report,
    isLoading,
    error,
    exportingFormat,
    exportError,
    handlePresetChange,
    handleFromChange,
    handleToChange,
    handleViewReport,
    handleRetry,
    handleExport,
  } = usePnlReport();

  const e4Warning = report?.warnings.find((item) => item.code === "E4") ?? report?.warnings[0] ?? null;

  return (
    <div className="flex flex-col" style={{ gap: "var(--space-xl)" }}>
      <div>
        <h1
          className="font-semibold"
          style={{
            color: "var(--color-text)",
            fontSize: "var(--text-heading-page)",
          }}
        >
          Báo cáo Lãi lỗ theo chi nhánh
        </h1>
        <p style={{ color: "var(--color-text-muted)", fontSize: "var(--text-body)" }}>
          Số liệu chỉ đọc để đối chiếu lãi lỗ theo phạm vi chi nhánh được gán.
        </p>
      </div>

      <PnlFilterBar
        preset={preset}
        from={from}
        to={to}
        isLoading={isLoading}
        exportingFormat={exportingFormat}
        canExport={Boolean(report) && !isLoading}
        onPresetChange={handlePresetChange}
        onFromChange={handleFromChange}
        onToChange={handleToChange}
        onViewReport={handleViewReport}
        onExport={(format) => void handleExport(format)}
      />

      {exportError && !error && (
        <Alert
          variant="error"
          code={exportError.code}
          message={
            exportError.message ||
            "Xuất báo cáo thất bại. Vui lòng thử lại; số liệu trên màn hình được giữ nguyên."
          }
        />
      )}

      <StateView
        isLoading={isLoading && !report}
        error={error}
        isEmpty={!report}
        onRetry={handleRetry}
        emptyTitle="Chưa có báo cáo"
        emptyDescription="Chọn kỳ báo cáo và bấm Xem báo cáo để tổng hợp lãi lỗ."
      >
        {report && (
          <div className="flex flex-col" style={{ gap: "var(--space-xl)" }}>
            {!report.has_transactions && (
              <Alert variant="info" message="Kỳ báo cáo chưa có giao dịch" />
            )}

            {e4Warning && (
              <div
                role="note"
                data-testid="pnl-e4-banner"
                style={{
                  border: `1px solid ${WARNING_COLORS.border}`,
                  backgroundColor: WARNING_COLORS.bg,
                  color: WARNING_COLORS.text,
                  borderRadius: "var(--radius-control)",
                  padding: "var(--space-lg)",
                  fontSize: "var(--text-body)",
                }}
              >
                <strong>Cảnh báo ({e4Warning.code}):</strong> {e4Warning.message}
              </div>
            )}

            <div
              className="flex flex-wrap items-center gap-2"
              style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}
            >
              <span>
                Kỳ đang xem: <strong>{report.period.from}</strong> →{" "}
                <strong>{report.period.to}</strong> (giờ Việt Nam UTC+7)
              </span>
            </div>

            <PnlBranchCards report={report} />
            <PnlBreakdownTable report={report} />
          </div>
        )}
      </StateView>
    </div>
  );
}
