/**
 * api/reports.ts — Gọi API Báo cáo Lãi lỗ P&L UC-32 (`docs/api.md` Mục 2.8).
 *
 * Mọi request đi qua `apiRequest`/`apiDownloadBlob` thuộc `api/client.ts`.
 */

import { ApiError, apiDownloadBlob, apiRequest } from "@/api/client";

export type PnlExportFormat = "csv" | "pdf";

export interface PnlBranchBreakdown {
  branch_id: number | null;
  branch_code: string;
  branch_name: string;
  branch_status: string;
  actual_revenue_vnd: number;
  subscription_revenue_vnd: number;
  cogs_vnd: number;
  wastage_cost_vnd: number;
  operating_cost_vnd: number;
  marketing_cost_vnd: number;
  net_profit_vnd: number;
  payment_count: number;
  allocation_count: number;
}

export interface PnlWarning {
  code: string;
  message: string;
}

export interface PnlReportResponse {
  period: {
    from: string;
    to: string;
  };
  has_transactions: boolean;
  branches: {
    SG: PnlBranchBreakdown;
    BL: PnlBranchBreakdown;
  };
  total: PnlBranchBreakdown;
  warnings: PnlWarning[];
}

export interface PnlPeriodQuery {
  from?: string;
  to?: string;
}

function buildPnlSearch(params: PnlPeriodQuery & { format?: PnlExportFormat } = {}): string {
  const search = new URLSearchParams();
  if (params.from) search.set("from", params.from);
  if (params.to) search.set("to", params.to);
  if (params.format) search.set("format", params.format);
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}

/** Lấy báo cáo lãi lỗ 3 khối `Sài Gòn` / `Bảo Lộc` / `Tổng hợp`. */
export function getPnlReport(params: PnlPeriodQuery = {}): Promise<PnlReportResponse> {
  return apiRequest<PnlReportResponse>(`/reports/pnl${buildPnlSearch(params)}`, {
    method: "GET",
  });
}

/**
 * Xuất báo cáo CSV/PDF rồi kích hoạt tải tệp trên trình duyệt.
 * Lỗi từ API hoặc tệp rỗng 0 byte đều ném `ApiError` để UI xử lý `E6` mà không đụng số liệu đang xem.
 */
export async function exportPnlReport(
  params: PnlPeriodQuery & { format: PnlExportFormat },
): Promise<{ filename: string | null }> {
  const { blob, filename } = await apiDownloadBlob(
    `/reports/pnl/exports${buildPnlSearch(params)}`,
    { method: "GET" },
  );

  if (!blob || blob.size === 0) {
    throw new ApiError(
      {
        code: "APP-000",
        message: "Máy chủ đang trục trặc, vui lòng thử lại sau một chút.",
        details: [],
      },
      500,
    );
  }

  const objectUrl = URL.createObjectURL(blob);
  try {
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = filename || `bao-cao-lai-lo-${params.format}`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  } finally {
    URL.revokeObjectURL(objectUrl);
  }

  return { filename };
}
