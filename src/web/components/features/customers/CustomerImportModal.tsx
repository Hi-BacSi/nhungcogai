"use client";

import { useMemo, useState, type ChangeEvent } from "react";

import {
  downloadCustomerImportTemplate,
  importCustomers,
  type CustomerImportResponse,
  type ImportDuplicateStrategy,
} from "@/api/customers";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { CustomerImportPreviewTable } from "@/components/features/customers/CustomerImportPreviewTable";
import { parseCustomerCsvText } from "@/lib/csv-customer-parser";
import { mapApiError, type MappedApiError } from "@/lib/api-error";

export interface CustomerImportModalProps {
  open: boolean;
  isAdmin: boolean;
  onClose: () => void;
  onCommitted: () => void;
}

function ImportSummaryBar({ response }: { response: CustomerImportResponse }) {
  const { summary } = response;
  return (
    <div
      className="rounded-md p-3"
      style={{
        border: "1px solid var(--color-border)",
        backgroundColor: "var(--color-surface-muted)",
        fontSize: "var(--text-caption)",
      }}
    >
      Tổng {summary.total} dòng · Hợp lệ {summary.valid} · Tạo mới {summary.created} · Điền bổ sung{" "}
      {summary.updated} · Bỏ qua {summary.skipped} · Lỗi {summary.failed}
    </div>
  );
}

function ImportFileInputs({
  rawText,
  strategy,
  isAdmin,
  loading,
  onTextChange,
  onFileChange,
  onStrategyChange,
  onDownloadTemplate,
}: {
  rawText: string;
  strategy: ImportDuplicateStrategy;
  isAdmin: boolean;
  loading: boolean;
  onTextChange: (text: string) => void;
  onFileChange: (e: ChangeEvent<HTMLInputElement>) => void;
  onStrategyChange: (value: ImportDuplicateStrategy) => void;
  onDownloadTemplate: () => void;
}) {
  return (
    <div className="flex flex-col" style={{ gap: "var(--space-md)" }}>
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="secondary" disabled={loading} onClick={onDownloadTemplate}>
          Tải file mẫu CSV
        </Button>
        <input
          id="customer-import-file"
          type="file"
          accept=".csv,text/csv,text/plain"
          disabled={loading}
          onChange={onFileChange}
          aria-label="Chọn tệp CSV để nhập khách hàng"
          className="text-sm"
        />
      </div>
      <Select
        id="customer-import-strategy"
        label="Cách xử lý khi trùng số điện thoại"
        value={strategy}
        disabled={loading}
        onChange={(e) => onStrategyChange(e.target.value as ImportDuplicateStrategy)}
      >
        <option value="SKIP">Bỏ qua dòng trùng SĐT</option>
        <option value="FILL_EMPTY">Chỉ điền bổ sung các trường đang trống</option>
      </Select>
      <div className="flex flex-col" style={{ gap: "var(--space-xs)" }}>
        <label htmlFor="customer-import-paste" className="font-medium" style={{ fontSize: "var(--text-body)" }}>
          Hoặc dán trực tiếp bảng từ Excel (CSV/TSV)
        </label>
        <textarea
          id="customer-import-paste"
          rows={4}
          value={rawText}
          disabled={loading}
          onChange={(e) => onTextChange(e.target.value)}
          placeholder="Dán dữ liệu có dòng tiêu đề: phone, full_name, default_address..."
          className="rounded-md p-2"
          style={{ border: "1px solid var(--color-border)", backgroundColor: "var(--color-bg)", color: "var(--color-text)", fontSize: "14px" }}
        />
      </div>
      {!isAdmin && (
        <p style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}>
          Tài khoản Sale &amp; CSKH chỉ nhập cột cơ bản trong phạm vi chi nhánh, không nhập cột khởi tạo tích điểm.
        </p>
      )}
    </div>
  );
}

function ImportModalActions({
  loading,
  committed,
  onClose,
  onPreview,
  onCommit,
}: {
  loading: boolean;
  committed: boolean;
  onClose: () => void;
  onPreview: () => void;
  onCommit: () => void;
}) {
  return (
    <div className="flex flex-wrap justify-end" style={{ gap: "var(--space-md)" }}>
      <Button variant="secondary" disabled={loading} onClick={onClose}>
        Đóng lại
      </Button>
      <Button variant="secondary" loading={loading} disabled={loading} onClick={onPreview}>
        Xem trước dữ liệu
      </Button>
      <Button variant="primary" loading={loading} disabled={loading || committed} onClick={onCommit}>
        Xác nhận lưu danh sách
      </Button>
    </div>
  );
}

export function CustomerImportModal({ open, isAdmin, onClose, onCommitted }: CustomerImportModalProps) {
  const [rawText, setRawText] = useState("");
  const [strategy, setStrategy] = useState<ImportDuplicateStrategy>("SKIP");
  const [preview, setPreview] = useState<CustomerImportResponse | null>(null);
  const [committed, setCommitted] = useState<CustomerImportResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<MappedApiError | null>(null);

  const parsed = useMemo(() => parseCustomerCsvText(rawText), [rawText]);
  if (!open) return null;

  const setLocalError = (code: string | null, message: string) =>
    setError({ general: { code, message }, fieldErrors: {} });

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setRawText(await file.text());
    setPreview(null);
    setCommitted(null);
    setError(null);
  }

  async function handleDownloadTemplate() {
    setError(null);
    setDownloading(true);
    try {
      await downloadCustomerImportTemplate();
    } catch (err) {
      setError(mapApiError(err));
    } finally {
      setDownloading(false);
    }
  }

  async function handlePreview() {
    setError(null);
    setCommitted(null);
    if (parsed.error) return setLocalError("VAL-001", parsed.error);
    if (parsed.rows.length === 0) {
      return setLocalError("BIZ-019", "Dữ liệu nhập vào đang trống, vui lòng chọn tệp hoặc dán dữ liệu.");
    }
    setLoading(true);
    try {
      setPreview(await importCustomers({ mode: "PREVIEW", duplicate_strategy: strategy, rows: parsed.rows }));
    } catch (err) {
      setError(mapApiError(err));
    } finally {
      setLoading(false);
    }
  }

  async function handleCommit() {
    if (loading) return;
    setError(null);
    if (parsed.rows.length === 0) return setLocalError("BIZ-019", "Không có dòng hợp lệ nào để lưu.");
    setLoading(true);
    try {
      setCommitted(await importCustomers({ mode: "COMMIT", duplicate_strategy: strategy, rows: parsed.rows }));
      onCommitted();
    } catch (err) {
      setError(mapApiError(err));
    } finally {
      setLoading(false);
    }
  }

  function handleClose() {
    setRawText("");
    setStrategy("SKIP");
    setPreview(null);
    setCommitted(null);
    setError(null);
    onClose();
  }

  const activeResult = committed ?? preview;

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="customer-import-title" className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ backgroundColor: "rgb(42 32 40 / 0.45)" }}>
      <div className="w-full max-w-2xl max-h-[90vh] overflow-auto flex flex-col" style={{ backgroundColor: "var(--color-bg)", border: "1px solid var(--color-border)", borderRadius: "var(--radius-card)", boxShadow: "var(--shadow-modal)", padding: "var(--space-xl)", gap: "var(--space-lg)" }}>
        <h2 id="customer-import-title" className="font-semibold" style={{ fontSize: "var(--text-heading-sm)" }}>
          Nhập danh sách khách hàng từ CSV/Excel
        </h2>
        <ImportFileInputs
          rawText={rawText} strategy={strategy} isAdmin={isAdmin} loading={loading || downloading}
          onTextChange={(text) => { setRawText(text); setPreview(null); setCommitted(null); }}
          onFileChange={handleFileChange} onStrategyChange={setStrategy} onDownloadTemplate={handleDownloadTemplate}
        />
        {error && (
          <Alert
            variant="error"
            code={error.general.code}
            message={error.general.message}
            onRetry={
              error.general.code === "APP-000" || error.general.code === "APP-001"
                ? handlePreview
                : undefined
            }
          />
        )}
        {!rawText.trim() && !activeResult && !error && (
          <div
            className="ncg-empty rounded-md p-4"
            style={{
              border: "1px dashed var(--color-border)",
              color: "var(--color-text-muted)",
              fontSize: "var(--text-caption)",
            }}
          >
            Chưa chọn tệp hoặc dán dữ liệu — tải file mẫu CSV hoặc dán bảng từ Excel để xem trước.
          </div>
        )}
        {activeResult && (
          <>
            <Alert variant={committed ? "success" : "info"} message={committed ? "Đã lưu danh sách khách hàng nhập khẩu." : "Kết quả xem trước dữ liệu nhập khách hàng:"} />
            <ImportSummaryBar response={activeResult} />
            <CustomerImportPreviewTable results={activeResult.results} />
          </>
        )}
        <ImportModalActions loading={loading} committed={Boolean(committed)} onClose={handleClose} onPreview={handlePreview} onCommit={handleCommit} />
      </div>
    </div>
  );
}

export default CustomerImportModal;
