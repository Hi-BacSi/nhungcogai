/**
 * lib/csv-customer-parser.ts — Phân tích CSV/TSV dán từ Excel cho UC-36.
 * Hỗ trợ UTF-8 BOM, dấu ngoặc kép, phân tách bằng dấu phẩy hoặc tab (TSV).
 */

import type { CustomerImportRowInput } from "@/api/customers";

const STANDARD_HEADERS = [
  "phone",
  "full_name",
  "default_address",
  "primary_branch_id",
  "care_owner_username",
  "source_channel",
  "tags",
  "note",
  "has_prior_delivery_history",
  "opening_loyalty_stamps",
  "opening_loyalty_reason",
] as const;

function detectDelimiter(firstLine: string): string {
  if (firstLine.includes("\t")) return "\t";
  if (firstLine.includes(";") && !firstLine.includes(",")) return ";";
  return ",";
}

function splitCsvLine(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      cells.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  cells.push(current);
  return cells;
}

function normalizeHeaderKey(raw: string): string {
  return raw.replace(/^\uFEFF/, "").trim().toLowerCase();
}

/**
 * Phân tích văn bản CSV/TSV thành mảng dòng khách hàng gửi lên `POST /api/customers/imports`.
 * Bỏ qua dòng trống hoàn toàn; trả `rows` rỗng nếu không đủ cột hoặc không có dòng dữ liệu.
 */
export function parseCustomerCsvText(text: string): {
  rows: CustomerImportRowInput[];
  error?: string;
} {
  const cleaned = text.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const lines = cleaned.split("\n").filter((line) => line.trim() !== "");
  if (lines.length === 0) return { rows: [], error: "Tệp hoặc dữ liệu dán vào đang trống." };

  const delimiter = detectDelimiter(lines[0]);
  const headerCells = splitCsvLine(lines[0], delimiter).map(normalizeHeaderKey);
  const columnIndex = new Map<string, number>();
  headerCells.forEach((h, idx) => columnIndex.set(h, idx));

  const hasPhone = columnIndex.has("phone");
  const hasName = columnIndex.has("full_name");
  if (!hasPhone || !hasName) {
    return {
      rows: [],
      error: "Thiếu cột bắt buộc 'phone' hoặc 'full_name'. Vui lòng dùng tệp mẫu CSV.",
    };
  }

  const rows: CustomerImportRowInput[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cells = splitCsvLine(lines[i], delimiter);
    const row: CustomerImportRowInput = {};
    for (const header of STANDARD_HEADERS) {
      const idx = columnIndex.get(header);
      if (idx === undefined) continue;
      const value = (cells[idx] ?? "").trim();
      if (value !== "") (row as Record<string, unknown>)[header] = value;
    }
    if (Object.keys(row).length > 0) rows.push(row);
  }

  return { rows };
}
