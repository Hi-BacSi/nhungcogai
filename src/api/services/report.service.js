/**
 * services/report.service.js — Nghiệp vụ Báo cáo Lãi lỗ P&L UC-32 (`SCR-09`).
 *
 * Ranh giới:
 *  - Không biết HTTP; chỉ ném `AppError(code, details)` để `loi.js` dịch.
 *  - Chỉ `ADMIN` và `ACCOUNTANT` (phạm vi GLOBAL, chỉ đọc) được xem & xuất báo cáo;
 *    vai trò khác → ghi `audit_logs.AUTH_DENIED` rồi ném `AUTH-002`.
 *  - Kỳ báo cáo chuẩn `YYYY-MM-DD` theo `Asia/Ho_Chi_Minh` (UTC+7), khoảng nửa mở
 *    `[from 00:00+07, (to+1) 00:00+07)`, tối đa 366 ngày → vi phạm `422 VAL-005`.
 *  - Bản đầu: chi phí Bản sau (`UC-07`, `UC-29`, `UC-30`) & doanh thu gói tháng
 *    (`UC-19`) mặc định `0 đ`, kèm cảnh báo `E4`.
 *  - Mọi lần xuất báo cáo (CSV/PDF) đều ghi `audit_logs.REPORT_EXPORTED`.
 *  - v1.1 (đóng TD-002): tổng hợp đủ Hao hụt (`UC-07`), Chi phí vận hành đã duyệt (`UC-29`),
 *    Chi phí marketing phân bổ (`UC-30`) theo từng chi nhánh và Tổng hợp; cảnh báo `E4` chỉ
 *    phát khi còn mẻ nấu thiếu chi phí hoặc chi nhánh đang hoạt động chưa ghi xăng/điện trong kỳ.
 */

import { fileURLToPath } from "node:url";
import PDFDocument from "pdfkit";

import { AUDIT_ACTIONS, ROLES } from "../config/roles.js";
import { AppError } from "../loi.js";
import { resolveAllowedBranchIds } from "../lib/scope.js";
import { addDaysToYmd, formatLocalDateYmd } from "./batch.service.js";

export const PNL_READ_ROLES = Object.freeze([ROLES.ADMIN, ROLES.ACCOUNTANT]);
export const MAX_REPORT_RANGE_DAYS = 366;
export const EXPORT_FORMATS = Object.freeze(["csv", "pdf"]);

const E4_BOTH_MESSAGE =
  "Có dữ liệu chi phí có thể chưa đủ trong kỳ (còn mẻ nấu thiếu chi phí và chi nhánh đang hoạt động chưa ghi chi phí xăng/điện).";
const E4_UNCOSTED_MESSAGE =
  "Có dữ liệu chi phí có thể chưa đủ trong kỳ (còn mẻ nấu thiếu chi phí).";
const E4_MISSING_OPEX_MESSAGE =
  "Có dữ liệu chi phí có thể chưa đủ trong kỳ (chi nhánh đang hoạt động chưa ghi chi phí xăng/điện trong kỳ).";

function buildE4Warnings(uncostedCount, missingCoreOpexCount) {
  if (uncostedCount > 0 && missingCoreOpexCount > 0) {
    return [{ code: "E4", message: E4_BOTH_MESSAGE }];
  }
  if (uncostedCount > 0) {
    return [{ code: "E4", message: E4_UNCOSTED_MESSAGE }];
  }
  if (missingCoreOpexCount > 0) {
    return [{ code: "E4", message: E4_MISSING_OPEX_MESSAGE }];
  }
  return [];
}

export const CSV_METRIC_ROWS = Object.freeze([
  ["Doanh thu thực thu", "actual_revenue_vnd"],
  ["Doanh thu gói tháng", "subscription_revenue_vnd"],
  ["Giá vốn & nguyên liệu (gồm hộp tặng)", "cogs_vnd"],
  ["Chi phí hao hụt", "wastage_cost_vnd"],
  ["Chi phí vận hành", "operating_cost_vnd"],
  ["Chi phí marketing", "marketing_cost_vnd"],
  ["Lợi nhuận ròng", "net_profit_vnd"],
]);

const REGULAR_FONT_PATH = fileURLToPath(
  new URL("../assets/fonts/DejaVuSans.ttf", import.meta.url),
);
const BOLD_FONT_PATH = fileURLToPath(
  new URL("../assets/fonts/DejaVuSans-Bold.ttf", import.meta.url),
);

/** Chuẩn hóa kỳ báo cáo `[from, to]` theo giờ Việt Nam (UTC+7). */
export function resolvePnlPeriod(query = {}, now = new Date()) {
  const fallbackTo = formatLocalDateYmd(now);
  const to = query.to || fallbackTo;
  const from = query.from || `${to.slice(0, 7)}-01`;

  const fromMs = Date.parse(`${from}T00:00:00Z`);
  const toMs = Date.parse(`${to}T00:00:00Z`);
  if (!Number.isFinite(fromMs) || !Number.isFinite(toMs) || fromMs > toMs) {
    throw new AppError("VAL-005", [{ field: "from", issue: "INVALID_RANGE" }]);
  }

  const inclusiveDays = Math.round((toMs - fromMs) / 86400000) + 1;
  if (inclusiveDays > MAX_REPORT_RANGE_DAYS) {
    throw new AppError("VAL-005", [{ field: "to", issue: "RANGE_TOO_LONG" }]);
  }

  return {
    from,
    to,
    fromTs: `${from}T00:00:00+07:00`,
    toTs: `${addDaysToYmd(to, 1)}T00:00:00+07:00`,
  };
}

/** Dựng 1 khối chi nhánh đủ 7 cấu phần lãi lỗ (v1.1: đọc thật hao hụt, vận hành, marketing). */
export function buildBranchPnlBlock(row = null) {
  const actualRevenueVnd = Number(row?.actual_revenue_vnd ?? 0);
  const subscriptionRevenueVnd = 0;
  const cogsVnd = Number(row?.cogs_vnd ?? 0);
  const wastageCostVnd = Number(row?.wastage_cost_vnd ?? 0);
  const operatingCostVnd = Number(row?.operating_cost_vnd ?? 0);
  const marketingCostVnd = Number(row?.marketing_cost_vnd ?? 0);
  const netProfitVnd =
    actualRevenueVnd +
    subscriptionRevenueVnd -
    (cogsVnd + wastageCostVnd + operatingCostVnd + marketingCostVnd);

  return {
    branch_id: row?.branch_id ?? null,
    branch_code: row?.branch_code ?? "",
    branch_name: row?.branch_name ?? "",
    branch_status: row?.branch_status ?? "",
    actual_revenue_vnd: actualRevenueVnd,
    subscription_revenue_vnd: subscriptionRevenueVnd,
    cogs_vnd: cogsVnd,
    wastage_cost_vnd: wastageCostVnd,
    operating_cost_vnd: operatingCostVnd,
    marketing_cost_vnd: marketingCostVnd,
    net_profit_vnd: netProfitVnd,
    payment_count: Number(row?.payment_count ?? 0),
    allocation_count: Number(row?.allocation_count ?? 0),
    loss_count: Number(row?.loss_count ?? 0),
    operating_expense_count: Number(row?.operating_expense_count ?? 0),
    marketing_allocation_count: Number(row?.marketing_allocation_count ?? 0),
  };
}

function zeroBranchBlock(code, name) {
  return buildBranchPnlBlock({
    branch_id: null,
    branch_code: code,
    branch_name: name,
    branch_status: "NOT_OPENED",
  });
}

function buildTotalBlock(blocks) {
  const total = {
    actual_revenue_vnd: 0,
    subscription_revenue_vnd: 0,
    cogs_vnd: 0,
    wastage_cost_vnd: 0,
    operating_cost_vnd: 0,
    marketing_cost_vnd: 0,
    net_profit_vnd: 0,
    payment_count: 0,
    allocation_count: 0,
    loss_count: 0,
    operating_expense_count: 0,
    marketing_allocation_count: 0,
  };
  for (const block of blocks) {
    for (const key of Object.keys(total)) {
      total[key] += Number(block[key] ?? 0);
    }
  }
  return total;
}

/** Chống CSV injection + chuẩn RFC 4180 cho 1 ô CSV. */
export function escapeCsvCell(value) {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") return String(value);

  let text = String(value);
  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  if (/[",\n\r]/.test(text)) {
    text = `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

function pnlBranchColumns(report) {
  const blocks = Object.values(report.branches ?? {});
  const columns = blocks.map((block) => ({
    title: `Chi nhánh ${block.branch_name || block.branch_code}`,
    csvTitle: `Chi nhánh ${block.branch_name || block.branch_code} (VND)`,
    block,
  }));
  if (report.total != null) {
    columns.push({ title: "Tổng hợp", csvTitle: "Tổng hợp (VND)", block: report.total });
  }
  return columns;
}

/** Dựng nội dung CSV UTF-8 có BOM cho báo cáo Lãi lỗ. */
export function buildPnlCsv(report) {
  const columns = pnlBranchColumns(report);
  const lines = [
    escapeCsvCell("Báo cáo lãi lỗ theo chi nhánh"),
    `${escapeCsvCell("Kỳ báo cáo")},${escapeCsvCell(
      `${report.period.from} → ${report.period.to}`,
    )}`,
    [escapeCsvCell("Chỉ tiêu"), ...columns.map((col) => escapeCsvCell(col.csvTitle))].join(","),
  ];

  for (const [label, key] of CSV_METRIC_ROWS) {
    lines.push(
      [
        escapeCsvCell(label),
        ...columns.map((col) => escapeCsvCell(col.block[key])),
      ].join(","),
    );
  }

  const warningText = (report.warnings ?? [])
    .map((item) => `${item.code}: ${item.message}`)
    .join(" | ");
  lines.push(
    [escapeCsvCell("Cảnh báo E4"), escapeCsvCell(warningText)].join(","),
  );

  return `\uFEFF${lines.join("\r\n")}\r\n`;
}

function formatVnd(value) {
  const num = Math.round(Number(value ?? 0));
  const sign = num < 0 ? "-" : "";
  const digits = String(Math.abs(num)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${sign}${digits} đ`;
}

function formatLocalDateTime(date) {
  const vn = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  const iso = vn.toISOString();
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)} ${iso.slice(11, 16)}`;
}

function drawPdfSummaryCard(doc, title, block, x, y, cardWidth, cardHeight, innerWidth) {
  const rowStep = Math.max(14, (cardHeight - 20) / 4);
  doc
    .roundedRect(x, y, cardWidth, cardHeight, 6)
    .lineWidth(0.8)
    .strokeColor("#d6d3d1")
    .stroke();
  doc.font("bold").fontSize(9).fillColor("#44403c").text(title, x + 10, y + 10, {
    width: innerWidth,
  });
  doc
    .font("regular")
    .fontSize(8.5)
    .fillColor("#1c1917")
    .text(`DT thực thu: ${formatVnd(block.actual_revenue_vnd)}`, x + 10, y + 10 + rowStep, {
      width: innerWidth,
    })
    .text(`Giá vốn (+tặng): ${formatVnd(block.cogs_vnd)}`, x + 10, y + 10 + rowStep * 2, {
      width: innerWidth,
    })
    .text(
      `CP hao hụt/vận hành/MKT: ${formatVnd(
        block.wastage_cost_vnd + block.operating_cost_vnd + block.marketing_cost_vnd,
      )}`,
      x + 10,
      y + 10 + rowStep * 3,
      { width: innerWidth },
    );
  doc
    .font("bold")
    .fontSize(10)
    .fillColor(block.net_profit_vnd < 0 ? "#b91c1c" : "#15803d")
    .text(`LÃI RÒNG: ${formatVnd(block.net_profit_vnd)}`, x + 10, y + cardHeight - 19, {
      width: innerWidth,
    });
}

function drawPdfSummaryCards(doc, report) {
  const cards = pnlBranchColumns(report).map((col) => [
    col.title === "Tổng hợp" ? "Tổng hợp toàn hệ thống" : col.title,
    col.block,
  ]);
  const marginLeft = doc.page.margins?.left ?? 40;
  const marginRight = doc.page.margins?.right ?? 40;
  const contentWidth = Math.max(300, (doc.page.width ?? 595) - marginLeft - marginRight);
  const gap = 10;
  const cardWidth = (contentWidth - gap * (cards.length - 1)) / cards.length;
  const innerWidth = cardWidth - 20;
  const y = doc.y ?? 108;
  const cardHeight = 92;

  cards.forEach(([title, block], index) => {
    const x = marginLeft + index * (cardWidth + gap);
    drawPdfSummaryCard(doc, title, block, x, y, cardWidth, cardHeight, innerWidth);
  });

  doc.y = y + cardHeight + 24;
}

function drawPdfBreakdownTable(doc, report) {
  const columns = pnlBranchColumns(report);
  const marginLeft = doc.page.margins?.left ?? 40;
  const marginRight = doc.page.margins?.right ?? 40;
  const contentWidth = Math.max(300, (doc.page.width ?? 595) - marginLeft - marginRight);
  const labelWidth = contentWidth * (columns.length <= 2 ? 0.55 : 0.41);
  const colWidth = (contentWidth - labelWidth) / columns.length;
  const labelX = marginLeft;
  const xPositions = columns.map((_, index) => labelX + labelWidth + index * colWidth);
  let y = doc.y ?? 224;

  doc.font("bold").fontSize(11).fillColor("#1c1917").text("Bảng bóc tách chi tiết cấu phần", labelX, y);
  y += 20;
  doc.font("bold").fontSize(8.5);
  doc.text("Chỉ tiêu", labelX, y, { width: labelWidth });
  columns.forEach((col, index) => {
    doc.text(col.title, xPositions[index], y, { width: colWidth, align: "right" });
  });
  y += 16;
  doc.moveTo(labelX, y).lineTo(marginLeft + contentWidth, y).lineWidth(0.8).strokeColor("#a8a29e").stroke();
  y += 6;

  CSV_METRIC_ROWS.forEach(([label, key], index) => {
    const isNet = key === "net_profit_vnd";
    const isTotalNegative = report.total != null && report.total[key] < 0;
    doc
      .font(isNet ? "bold" : "regular")
      .fontSize(8.5)
      .fillColor(isNet && isTotalNegative ? "#b91c1c" : "#1c1917");
    doc.text(label, labelX, y, { width: labelWidth });
    columns.forEach((col, colIndex) => {
      doc.text(formatVnd(col.block[key]), xPositions[colIndex], y, {
        width: colWidth,
        align: "right",
      });
    });
    y += 20;
    if (index < CSV_METRIC_ROWS.length - 1) {
      doc
        .moveTo(labelX, y - 5)
        .lineTo(marginLeft + contentWidth, y - 5)
        .lineWidth(0.4)
        .strokeColor("#e7e5e4")
        .stroke();
    }
  });

  doc.y = y + 12;
  return doc.y;
}

/** Dựng tệp PDF A4 tiếng Việt có dấu cho báo cáo Lãi lỗ. */
export function buildPnlPdf(report, actor = null, now = new Date()) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      margin: 40,
      info: { Title: "Báo cáo lãi lỗ theo chi nhánh" },
    });
    const chunks = [];
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    doc.registerFont("regular", REGULAR_FONT_PATH);
    doc.registerFont("bold", BOLD_FONT_PATH);

    doc
      .font("bold")
      .fontSize(16)
      .fillColor("#1c1917")
      .text("BÁO CÁO LÃI LỖ THEO CHI NHÁNH", 40, 40, { width: 515, align: "center" });
    doc
      .font("regular")
      .fontSize(10)
      .fillColor("#57534e")
      .text(`Kỳ báo cáo: ${report.period.from} → ${report.period.to} (giờ Việt Nam UTC+7)`, 40, 64, {
        width: 515,
        align: "center",
      });

    drawPdfSummaryCards(doc, report);
    const nextY = drawPdfBreakdownTable(doc, report);

    const warningText = (report.warnings ?? [])
      .map((item) => `${item.code}: ${item.message}`)
      .join(" | ");
    if (warningText) {
      doc
        .font("bold")
        .fontSize(9)
        .fillColor("#b45309")
        .text(`Cảnh báo: ${warningText}`, 40, nextY, {
          width: 515,
        });
    }

    const actorName = actor?.full_name || actor?.username || "Không xác định";
    doc
      .font("regular")
      .fontSize(8.5)
      .fillColor("#57534e")
      .text(`Người xuất: ${actorName} · Thời điểm xuất: ${formatLocalDateTime(now)}`, 40, 780, {
        width: 515,
        align: "right",
      });

    doc.end();
  });
}

/** Chặn truy cập báo cáo lãi lỗ ngoài `ADMIN`/`ACCOUNTANT` và ghi `audit_logs.AUTH_DENIED`. */
export async function guardPnlAccess(actor, auditLogRepository = null) {
  const scope = resolveAllowedBranchIds(actor, PNL_READ_ROLES);
  if (scope.hasAccess) return scope;
  if (auditLogRepository?.recordAuditLog) {
    try {
      await auditLogRepository.recordAuditLog({
        actorUserId: actor?.id ?? null,
        branchId: null,
        actionType: AUDIT_ACTIONS.AUTH_DENIED,
        entityType: "reports",
        entityId: null,
        reason: "Không đủ quyền truy cập báo cáo lãi lỗ (UC-32).",
      });
    } catch {
      // Không để lỗi ghi log phụ che mất mã 403 AUTH-002.
    }
  }
  throw new AppError("AUTH-002");
}

async function recordReportAuthDenied(auditLogRepository, actor, branchId, reason) {
  if (!auditLogRepository?.recordAuditLog) return;
  try {
    await auditLogRepository.recordAuditLog({
      actorUserId: actor?.id ?? null,
      branchId,
      actionType: AUDIT_ACTIONS.AUTH_DENIED,
      entityType: "reports",
      entityId: null,
      reason,
    });
  } catch {
    // Không để lỗi ghi log phụ che mất mã 403 AUTH-002.
  }
}

function resolveRequestedBranchId(query) {
  const raw = query?.branch_id ?? query?.branchId;
  if (raw == null || raw === "") return null;
  const num = Number(raw);
  return Number.isInteger(num) && num > 0 ? num : NaN;
}

function buildPnlBranchesPayload(scope, allBlocks) {
  if (scope.isGlobal) {
    const sgBlock = allBlocks.find((b) => b.branch_code === "SG") ?? zeroBranchBlock("SG", "Sài Gòn");
    const blBlock = allBlocks.find((b) => b.branch_code === "BL") ?? zeroBranchBlock("BL", "Bảo Lộc");
    return { branches: { SG: sgBlock, BL: blBlock }, total: buildTotalBlock(allBlocks) };
  }
  const branches = {};
  for (const block of allBlocks) {
    branches[block.branch_code] = block;
  }
  return { branches, total: null };
}

/**
 * Tạo service báo cáo Lãi lỗ UC-32.
 * @param {{
 *   reportRepository: object,
 *   auditLogRepository?: object | null,
 *   now?: () => Date,
 * }} deps
 */
export function createReportService({
  reportRepository,
  auditLogRepository = null,
  now = () => new Date(),
}) {
  async function getPnlReport(actor, query = {}) {
    const scope = await guardPnlAccess(actor, auditLogRepository);
    const requestedBranchId = resolveRequestedBranchId(query);
    if (
      requestedBranchId != null &&
      (!Number.isInteger(requestedBranchId) ||
        (!scope.isGlobal && !scope.branchIds.includes(String(requestedBranchId))))
    ) {
      await recordReportAuthDenied(
        auditLogRepository,
        actor,
        Number.isInteger(requestedBranchId) ? requestedBranchId : null,
        "Xem báo cáo lãi lỗ chi nhánh ngoài phạm vi (UC-32).",
      );
      throw new AppError("AUTH-002");
    }

    const period = resolvePnlPeriod(query, now());
    const allowedBranchIds = scope.isGlobal ? null : scope.branchIds.map(Number);
    const rows = await reportRepository.findBranchPnlRows({
      fromTs: period.fromTs,
      toTs: period.toTs,
      fromYmd: period.from,
      toYmd: period.to,
      allowedBranchIds,
    });
    const [uncostedCount, missingCoreOpexCount] = await Promise.all([
      reportRepository.countUncostedBatches
        ? reportRepository.countUncostedBatches({
            fromYmd: period.from,
            toYmd: period.to,
            allowedBranchIds,
          })
        : 0,
      reportRepository.countActiveBranchesMissingCoreOpex
        ? reportRepository.countActiveBranchesMissingCoreOpex({
            fromYmd: period.from,
            toYmd: period.to,
            allowedBranchIds,
          })
        : 0,
    ]);

    const allBlocks = rows.map((row) => buildBranchPnlBlock(row));
    const { branches, total } = buildPnlBranchesPayload(scope, allBlocks);
    const hasTransactions = allBlocks.some(
      (b) =>
        b.payment_count > 0 ||
        b.allocation_count > 0 ||
        b.loss_count > 0 ||
        b.operating_expense_count > 0 ||
        b.marketing_allocation_count > 0,
    );

    return {
      period: { from: period.from, to: period.to },
      has_transactions: hasTransactions,
      branches,
      total,
      warnings: buildE4Warnings(uncostedCount, missingCoreOpexCount),
    };
  }

  async function exportPnlReport(actor, payload = {}) {
    const format = payload?.format;
    if (!EXPORT_FORMATS.includes(format)) {
      throw new AppError("VAL-001", [{ field: "format", issue: "INVALID_ENUM" }]);
    }

    const report = await getPnlReport(actor, {
      from: payload.from,
      to: payload.to,
    });
    const exportedAt = now();

    const buffer =
      format === "csv"
        ? Buffer.from(buildPnlCsv(report), "utf8")
        : await buildPnlPdf(report, actor, exportedAt);
    const contentType =
      format === "csv" ? "text/csv; charset=utf-8" : "application/pdf";
    const filename = `bao-cao-lai-lo-${report.period.from}_${report.period.to}.${format}`;

    if (auditLogRepository?.recordAuditLog) {
      await auditLogRepository.recordAuditLog({
        actorUserId: actor?.id ?? null,
        branchId: null,
        actionType: AUDIT_ACTIONS.REPORT_EXPORTED,
        entityType: "reports",
        entityId: null,
        afterValue: { format, from: report.period.from, to: report.period.to },
        reason: `Xuất báo cáo lãi lỗ (${format.toUpperCase()}) kỳ ${report.period.from} → ${report.period.to}`,
      });
    }

    return { buffer, contentType, filename };
  }

  return { getPnlReport, exportPnlReport };
}

export default createReportService;
