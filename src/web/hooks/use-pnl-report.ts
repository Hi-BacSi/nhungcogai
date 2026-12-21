"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import {
  exportPnlReport,
  getPnlReport,
  type PnlExportFormat,
  type PnlReportResponse,
} from "@/api/reports";
import { toUiErrorWithFallback, type UiActionError } from "@/lib/api-error";
import { formatDateToYmdVn } from "@/lib/date-vn";

export type PnlPeriodPreset = "THIS_MONTH" | "THIS_WEEK" | "CUSTOM";

export type PnlUiError = UiActionError;

/** Khoảng ngày mặc định theo giờ Việt Nam (`Tháng này` / `Tuần này`). */
export function computePresetRange(
  preset: Exclude<PnlPeriodPreset, "CUSTOM"> | PnlPeriodPreset,
  today = new Date(),
): { from: string; to: string } {
  const to = formatDateToYmdVn(today);
  if (preset === "THIS_WEEK") {
    const dayOfWeek = new Date(`${to}T00:00:00Z`).getUTCDay() || 7;
    const mondayMs = Date.parse(`${to}T00:00:00Z`) - (dayOfWeek - 1) * 86400000;
    return { from: new Date(mondayMs).toISOString().slice(0, 10), to };
  }
  return { from: `${to.slice(0, 7)}-01`, to };
}

/** Hook quản lý kỳ báo cáo, tải số liệu chống race và xuất CSV/PDF độc lập (`E6`). */
export function usePnlReport() {
  const [initialRange] = useState(() => computePresetRange("THIS_MONTH"));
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
      const data = await getPnlReport({
        from: targetFrom || undefined,
        to: targetTo || undefined,
      });
      if (!mountedRef.current || requestId !== requestIdRef.current) return;
      setReport(data);
    } catch (err) {
      if (!mountedRef.current || requestId !== requestIdRef.current) return;
      setError(
        toUiErrorWithFallback(
          err,
          "Không tải được báo cáo lãi lỗ, vui lòng thử lại sau một chút.",
        ),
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

  // Khi quay lại tab sau nửa đêm, tự tính lại kỳ `Tháng này` / `Tuần này` nếu lệch ngày.
  useEffect(() => {
    function handleVisibilityChange() {
      if (document.visibilityState !== "visible") return;
      if (preset === "CUSTOM") return;
      const fresh = computePresetRange(preset);
      if (fresh.from !== from || fresh.to !== to) {
        setFrom(fresh.from);
        setTo(fresh.to);
        void loadReport(fresh.from, fresh.to);
      }
    }
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [preset, from, to, loadReport]);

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

  const resolveCurrentRange = useCallback(() => {
    if (preset === "CUSTOM") return { from, to };
    const fresh = computePresetRange(preset);
    setFrom(fresh.from);
    setTo(fresh.to);
    return fresh;
  }, [preset, from, to]);

  const handleViewReport = useCallback(() => {
    const range = resolveCurrentRange();
    void loadReport(range.from, range.to);
  }, [resolveCurrentRange, loadReport]);

  const handleRetry = useCallback(() => {
    const range = resolveCurrentRange();
    void loadReport(range.from, range.to);
  }, [resolveCurrentRange, loadReport]);

  const handleExport = useCallback(
    async (format: PnlExportFormat) => {
      setExportingFormat(format);
      setExportError(null);
      try {
        await exportPnlReport({ from: from || undefined, to: to || undefined, format });
      } catch (err) {
        if (!mountedRef.current) return;
        setExportError(
          toUiErrorWithFallback(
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
