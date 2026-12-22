"use client";

import type { CustomerImportResultItem } from "@/api/customers";
import { Badge } from "@/components/ui/Badge";

const STATUS_LABEL: Record<string, { label: string; tone: "success" | "info" | "warning" | "danger" }> = {
  CREATED: { label: "Tạo mới", tone: "success" },
  UPDATED: { label: "Điền bổ sung", tone: "info" },
  SKIPPED: { label: "Bỏ qua", tone: "warning" },
  FAILED: { label: "Lỗi dòng", tone: "danger" },
};

const ISSUE_LABEL: Record<string, string> = {
  REQUIRED: "Thiếu thông tin bắt buộc",
  INVALID_PHONE: "SĐT sai định dạng",
  INVALID_SOURCE_CHANNEL: "Nguồn khách không hợp lệ",
  TOO_LONG: "Vượt quá 500 ký tự",
  TOO_MANY_TAGS: "Tối đa 5 nhãn",
  TAG_TOO_LONG: "Nhãn quá 50 ký tự",
  INVALID_BRANCH: "Chi nhánh không hợp lệ",
  USER_NOT_FOUND: "Không tìm thấy người phụ trách",
  INVALID_OPENING_STAMPS: "Số lần tích khởi tạo phải từ 0 đến 4",
  OPENING_REASON_REQUIRED: "Thiếu lý do khởi tạo số lần tích",
  OPENING_REASON_TOO_LONG: "Lý do khởi tạo quá 500 ký tự",
  DUPLICATE_IN_FILE: "Trùng SĐT trong cùng tệp",
  DUPLICATE_PHONE: "Đã có hồ sơ khách với SĐT này",
  NO_EMPTY_FIELDS: "Không còn trường trống để điền",
  FORBIDDEN_UPDATE_SCOPE: "Không có quyền cập nhật hồ sơ này",
};

function formatIssues(issues?: Array<{ field?: string; issue?: string }>): string {
  if (!issues || issues.length === 0) return "—";
  return issues
    .map((item) => {
      const text = ISSUE_LABEL[item.issue ?? ""] ?? item.issue ?? "Lỗi dữ liệu";
      return item.field ? `${item.field}: ${text}` : text;
    })
    .join("; ");
}

export interface CustomerImportPreviewTableProps {
  results: CustomerImportResultItem[];
}

export function CustomerImportPreviewTable({ results }: CustomerImportPreviewTableProps) {
  return (
    <div
      className="max-h-72 overflow-auto rounded-md"
      style={{ border: "1px solid var(--color-border)" }}
    >
      <table className="w-full text-left" style={{ fontSize: "var(--text-caption)" }}>
        <thead style={{ backgroundColor: "var(--color-surface-muted)" }}>
          <tr>
            <th className="p-2">Dòng</th>
            <th className="p-2">SĐT</th>
            <th className="p-2">Trạng thái</th>
            <th className="p-2">Ghi chú</th>
          </tr>
        </thead>
        <tbody>
          {results.map((item) => {
            const meta = STATUS_LABEL[item.status] ?? { label: item.status, tone: "neutral" as const };
            return (
              <tr
                key={item.row_number}
                style={{ borderTop: "1px solid var(--color-border)" }}
              >
                <td className="ncg-num p-2">{item.row_number}</td>
                <td className="ncg-num p-2">{item.phone ?? "—"}</td>
                <td className="p-2">
                  <Badge label={meta.label} tone={meta.tone} />
                </td>
                <td className="p-2">{formatIssues(item.issues)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default CustomerImportPreviewTable;
