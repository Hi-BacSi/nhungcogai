"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { ApiError } from "@/api/client";
import {
  exportPnlReport,
  getPnlReport,
  type PnlExportFormat,
  type PnlReportResponse,
} from "@/api/reports";

export type PnlPeriodPreset = "THIS_MONTH" | "THIS_WEEK" | "CUSTOM";

export interface PnlUiError {
  code: string | null;
  message: string;
}

const VN_YMD_FORMATTER = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Ho_Chi_Minh",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function formatYmdVn(date: Date): string {
  return VN_YMD_FORMATTER.format(date);
}

/** Khoảng ngày mặc định theo giờ Việt Nam (`Tháng này` / `Tuần này`). */
export function computePresetRange(
  preset: PnlPeriodPreset,
  today = new Date(),
): { from: string; to: string } {
  const to = formatYmdVn(today);
  if (preset === "THIS_WEEK") {
    const dayOfWeek = new Date(`${to}T00:00:00Z`).getUTCDay() || 7;
    const mondayMs = Date.parse(`${to}T00:00:00Z`) - (dayOfWeek - 1) * 86400000;
    return { from: new Date(mondayMs).toISOString().slice(0, 10), to };
  }
  return { from: `${to.slice(0, 7)}-01`, to };
}

function toUiError(err: unknown, fallbackMessage: string): PnlUiError {
  if (err instanceof ApiError) {
    return { code: err.code, message: err.message };
  }
  return { code: null, message: fallbackMessage };
}

/** Hook quản lý kỳ báo cáo, tải số liệu chống race và xuất CSV/PDF độc lập (`E6`). */
export function usePnlReport() {
  const initialRangeRef = useRef(computePresetRange("THIS_MONTH"));
  const initialRange = initialRangeRef.current;

  const [preset, setPreset] = useState<PnlPeriodPreset>("THIS_MONTH");
  const [from, setFrom] = useState(initialRange.from);
  const [to, setTo] = useState(initialRange.to);
  const [report, setReport] = useState<PnlReportResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<PnlUiError | null>(null);
  const [exportingFormat, setExportingFormat] = useState<PnlExportFormat | null>(null);
  const [exportError, setExportError] = useState<PnlUiError | null>(null);

  const requestIdRef = useRef(0);
  const mountedRef = useRef(true);

  const loadReport = useCallback(async (targetFrom: string, targetTo: string) => {
    const requestId = ++requestIdRef.current;
    setIsLoading(true);
    setError(null);
    setExportError(null);
    try {
      const data = await getPnlReport({ from: targetFrom || undefined, to: targetTo || undefined });
      if (!mountedRef.current || requestId !== requestIdRef.current) return;
      setReport(data);
    } catch (err) {
      if (!mountedRef.current || requestId !== requestIdRef.current) return;
      setError(
        toUiError(err, "Không tải được báo cáo lãi lỗ, vui lòng thử lại sau một chút."),
      );
    } finally {
      if (mountedRef.current && requestId === requestIdRef.current) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    void loadReport(initialRange.from, initialRange.to);
    return () => {
      mountedRef.current = false;
    };
  }, [loadReport, initialRange.from, initialRange.to]);

  const handlePresetChange = useCallback(
    (nextPreset: PnlPeriodPreset) => {
      setPreset(nextPreset);
      if (nextPreset === "CUSTOM") return;
      const range = computePresetRange(nextPreset);
      setFrom(range.from);
      setTo(range.to);
      void loadReport(range.from, range.to);
    },
    [loadReport],
  );

  const handleFromChange = useCallback((value: string) => {
    setPreset("CUSTOM");
    setFrom(value);
  }, []);

  const handleToChange = useCallback((value: string) => {
    setPreset("CUSTOM");
    setTo(value);
  }, []);

  const handleViewReport = useCallback(() => {
    void loadReport(from, to);
  }, [from, to, loadReport]);

  const handleRetry = useCallback(() => {
    void loadReport(from, to);
  }, [from, to, loadReport]);

  const handleExport = useCallback(
    async (format: PnlExportFormat) => {
      setExportingFormat(format);
      setExportError(null);
      try {
        await exportPnlReport({ from: from || undefined, to: to || undefined, format });
      } catch (err) {
        if (!mountedRef.current) return;
        setExportError(
          toUiError(
            err,
            "Xuất báo cáo thất bại. Vui lòng thử lại; số liệu trên màn hình được giữ nguyên.",
          ),
        );
      } finally {
        if (mountedRef.current) {
          setExportingFormat(null);
        }
      }
    },
    [from, to],
  );

  return {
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
  };
}

export default usePnlReport;
