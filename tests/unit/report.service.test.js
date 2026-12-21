import { describe, expect, it, vi } from "vitest";

import { AUDIT_ACTIONS, ROLES, SCOPE_TYPES } from "../../src/api/config/roles.js";
import { createReportRepository } from "../../src/api/repositories/report.repository.js";
import {
  MAX_REPORT_RANGE_DAYS,
  PNL_READ_ROLES,
  buildBranchPnlBlock,
  buildPnlCsv,
  buildPnlPdf,
  createReportService,
  escapeCsvCell,
  resolvePnlPeriod,
} from "../../src/api/services/report.service.js";

function makeAuthUser(id, roleCode) {
  return {
    id,
    username: `u${id}@local`,
    full_name: `User ${id}`,
    assignments: [{ role_code: roleCode, scope_type: SCOPE_TYPES.GLOBAL, branch_id: null }],
  };
}

const ADMIN = makeAuthUser(1, ROLES.ADMIN);
const ACCOUNTANT = makeAuthUser(5, ROLES.ACCOUNTANT);
const SALE_SG = makeAuthUser(2, ROLES.SALE_CSKH);
const BRANCH_OPS_SG = makeAuthUser(3, ROLES.BRANCH_OPS);
const SHIPPER_SG = makeAuthUser(4, ROLES.SHIPPER);

/** Mốc cố định 10:00 sáng 19/12/2026 giờ Việt Nam. */
const FIXED_NOW = new Date("2026-12-19T10:00:00+07:00");

/** Số liệu seed tháng 12/2026 (Phương án B — Chủ dự án chốt). */
const SEED_DEC_ROWS = [
  {
    branch_id: 1,
    branch_code: "SG",
    branch_name: "Sài Gòn",
    branch_status: "ACTIVE",
    actual_revenue_vnd: 105000,
    payment_count: 2,
    cogs_vnd: 44693,
    allocation_count: 2,
  },
  {
    branch_id: 2,
    branch_code: "BL",
    branch_name: "Bảo Lộc",
    branch_status: "NOT_OPENED",
    actual_revenue_vnd: 0,
    payment_count: 0,
    cogs_vnd: 0,
    allocation_count: 0,
  },
];

function buildReportEnvelope() {
  const sg = buildBranchPnlBlock(SEED_DEC_ROWS[0]);
  const bl = buildBranchPnlBlock(SEED_DEC_ROWS[1]);
  return {
    period: { from: "2026-12-01", to: "2026-12-19" },
    has_transactions: true,
    branches: { SG: sg, BL: bl },
    total: {
      actual_revenue_vnd: 105000,
      subscription_revenue_vnd: 0,
      cogs_vnd: 44693,
      wastage_cost_vnd: 0,
      operating_cost_vnd: 0,
      marketing_cost_vnd: 0,
      net_profit_vnd: 60307,
      payment_count: 2,
      allocation_count: 2,
    },
    warnings: [{ code: "E4", message: "Có dữ liệu chi phí có thể chưa đủ trong kỳ." }],
  };
}

function makeServiceHarness(overrides = {}) {
  const state = { audits: [] };
  const rows = overrides.rows ?? SEED_DEC_ROWS;
  const uncosted = overrides.uncostedCount ?? 0;
  const missingCoreOpex = overrides.missingCoreOpexCount ?? 0;

  const reportRepository = {
    async findBranchPnlRows() {
      return rows;
    },
    async countUncostedBatches() {
      return uncosted;
    },
    async countActiveBranchesMissingCoreOpex() {
      return missingCoreOpex;
    },
  };

  const auditLogRepository = {
    async recordAuditLog(entry) {
      state.audits.push(entry);
    },
  };

  const service = createReportService({
    reportRepository,
    auditLogRepository,
    now: () => new Date(overrides.now ?? FIXED_NOW),
  });

  return { service, state, reportRepository };
}

describe("Checklist UC-32 — Nghiệp vụ Báo cáo Lãi lỗ & Xuất CSV/PDF (Unit)", () => {
  it("resolvePnlPeriod: mặc định [ngày 01 tháng hiện tại → hôm nay] theo Asia/Ho_Chi_Minh (UTC+7)", () => {
    const period = resolvePnlPeriod({}, FIXED_NOW);
    expect(period.from).toBe("2026-12-01");
    expect(period.to).toBe("2026-12-19");
    expect(period.fromTs).toBe("2026-12-01T00:00:00+07:00");
    expect(period.toTs).toBe("2026-12-20T00:00:00+07:00");
  });

  it("resolvePnlPeriod: nhận kỳ hợp lệ và chặn kỳ vượt 366 ngày → VAL-005", () => {
    const ok = resolvePnlPeriod({ from: "2026-11-01", to: "2026-11-30" }, FIXED_NOW);
    expect(ok.from).toBe("2026-11-01");
    expect(ok.to).toBe("2026-11-30");
    expect(ok.toTs).toBe("2026-12-01T00:00:00+07:00");

    expect(() => resolvePnlPeriod({ from: "2026-12-20", to: "2026-12-01" }, FIXED_NOW))
      .toThrowError(/VAL-005/);
    expect(() => resolvePnlPeriod({ from: "2020-01-01", to: "2026-12-19" }, FIXED_NOW))
      .toThrowError(/VAL-005/);
    expect(MAX_REPORT_RANGE_DAYS).toBe(366);
  });

  it("buildBranchPnlBlock: SG = 105.000 − 44.693 = +60.307 đ; Bảo Lộc = 0 đ; chi phí Bản sau luôn 0 đ", () => {
    const sg = buildBranchPnlBlock(SEED_DEC_ROWS[0]);
    expect(sg.actual_revenue_vnd).toBe(105000);
    expect(sg.cogs_vnd).toBe(44693);
    expect(sg.net_profit_vnd).toBe(60307);
    expect(sg.subscription_revenue_vnd).toBe(0);
    expect(sg.wastage_cost_vnd).toBe(0);
    expect(sg.operating_cost_vnd).toBe(0);
    expect(sg.marketing_cost_vnd).toBe(0);

    const bl = buildBranchPnlBlock(SEED_DEC_ROWS[1]);
    expect(bl.net_profit_vnd).toBe(0);
    expect(buildBranchPnlBlock(null).net_profit_vnd).toBe(0);
  });

  it("getPnlReport: ADMIN xem kỳ tháng 12 trả 3 khối + total, has_transactions = true, không cảnh báo khi đủ chi phí", async () => {
    const { service, state } = makeServiceHarness();
    const result = await service.getPnlReport(ADMIN, {});

    expect(result.period).toEqual({ from: "2026-12-01", to: "2026-12-19" });
    expect(result.branches.SG.net_profit_vnd).toBe(60307);
    expect(result.branches.BL.net_profit_vnd).toBe(0);
    expect(result.total.net_profit_vnd).toBe(60307);
    expect(result.total.actual_revenue_vnd).toBe(105000);
    expect(result.total.cogs_vnd).toBe(44693);
    expect(result.has_transactions).toBe(true);
    expect(result.warnings).toEqual([]);
    expect(state.audits).toHaveLength(0);
  });

  it("getPnlReport: kỳ rỗng trả has_transactions = false + chỉ tiêu 0 đ (E3)", async () => {
    const zeroRow = {
      branch_id: 1,
      branch_code: "SG",
      branch_name: "Sài Gòn",
      branch_status: "ACTIVE",
      actual_revenue_vnd: 0,
      payment_count: 0,
      cogs_vnd: 0,
      allocation_count: 0,
    };
    const blRow = { ...zeroRow, branch_id: 2, branch_code: "BL", branch_name: "Bảo Lộc", branch_status: "NOT_OPENED" };
    const { service } = makeServiceHarness({ rows: [zeroRow, blRow] });

    const result = await service.getPnlReport(ADMIN, { from: "2024-01-01", to: "2024-01-31" });
    expect(result.has_transactions).toBe(false);
    expect(result.total.actual_revenue_vnd).toBe(0);
    expect(result.total.net_profit_vnd).toBe(0);
  });

  it("getPnlReport: cảnh báo E4 phản ánh mẻ nấu thiếu chi phí hoặc thiếu chi phí xăng/điện; đủ chi phí thì không cảnh báo", async () => {
    const uncostedRes = await makeServiceHarness({ uncostedCount: 2 }).service.getPnlReport(
      ADMIN,
      {},
    );
    expect(uncostedRes.warnings[0].code).toBe("E4");
    expect(uncostedRes.warnings[0].message).toMatch(/mẻ nấu thiếu chi phí/);

    const missingOpexRes = await makeServiceHarness({
      missingCoreOpexCount: 1,
    }).service.getPnlReport(ADMIN, {});
    expect(missingOpexRes.warnings).toHaveLength(1);
    expect(missingOpexRes.warnings[0].code).toBe("E4");
    expect(missingOpexRes.warnings[0].message).toMatch(/xăng\/điện/);

    const bothRes = await makeServiceHarness({
      uncostedCount: 1,
      missingCoreOpexCount: 1,
    }).service.getPnlReport(ADMIN, {});
    expect(bothRes.warnings).toHaveLength(1);
    expect(bothRes.warnings[0].message).toMatch(/mẻ nấu thiếu chi phí/);
    expect(bothRes.warnings[0].message).toMatch(/xăng\/điện/);

    const completeRes = await makeServiceHarness({
      uncostedCount: 0,
      missingCoreOpexCount: 0,
    }).service.getPnlReport(ADMIN, {});
    expect(completeRes.warnings).toEqual([]);
  });

  it("countActiveBranchesMissingCoreOpex: SQL kiểm thiếu xăng HOẶC điện (DELIVERY_FUEL OR FRIDGE_ELECTRICITY) và bật E4 khi thiếu 1 trong 2", async () => {
    const queries = [];
    const fakePool = {
      async query(sql, params) {
        queries.push({ sql, params });
        return { rows: [{ count: 1 }] };
      },
    };
    const repo = createReportRepository({ pool: fakePool });
    const count = await repo.countActiveBranchesMissingCoreOpex({
      fromYmd: "2026-12-01",
      toYmd: "2026-12-31",
    });

    expect(count).toBe(1);
    expect(queries).toHaveLength(1);
    expect(queries[0].sql).toMatch(/NOT EXISTS[\s\S]*DELIVERY_FUEL/);
    expect(queries[0].sql).toMatch(/OR NOT EXISTS[\s\S]*FRIDGE_ELECTRICITY/);

    const { service } = makeServiceHarness({
      uncostedCount: 0,
      missingCoreOpexCount: count,
    });
    const report = await service.getPnlReport(ADMIN, { from: "2026-12-01", to: "2026-12-31" });
    expect(report.warnings).toHaveLength(1);
    expect(report.warnings[0].code).toBe("E4");
    expect(report.warnings[0].message).toMatch(/xăng\/điện/);
  });

  it("TC-129 (đóng TD-002): đầy đủ Doanh thu, Giá vốn, Hao hụt, Vận hành đã duyệt, Marketing tách SG/BL/Tổng", async () => {
    // Đáp án tính tay chốt trước:
    // SG: 1.000.000 − (350.000 + 45.000 + 120.000 + 200.000) = 285.000 đ
    // BL:   400.000 − (150.000 +   9.000 +  50.000 + 100.000) =  91.000 đ
    // Tổng: 1.400.000 − (500.000 + 54.000 + 170.000 + 300.000) = 376.000 đ
    const rows = [
      {
        branch_id: 1,
        branch_code: "SG",
        branch_name: "Sài Gòn",
        branch_status: "ACTIVE",
        actual_revenue_vnd: 1000000,
        payment_count: 3,
        cogs_vnd: 350000,
        allocation_count: 2,
        wastage_cost_vnd: 45000,
        loss_count: 1,
        operating_cost_vnd: 120000,
        operating_expense_count: 2,
        marketing_cost_vnd: 200000,
        marketing_allocation_count: 1,
      },
      {
        branch_id: 2,
        branch_code: "BL",
        branch_name: "Bảo Lộc",
        branch_status: "ACTIVE",
        actual_revenue_vnd: 400000,
        payment_count: 1,
        cogs_vnd: 150000,
        allocation_count: 1,
        wastage_cost_vnd: 9000,
        loss_count: 1,
        operating_cost_vnd: 50000,
        operating_expense_count: 1,
        marketing_cost_vnd: 100000,
        marketing_allocation_count: 1,
      },
    ];
    const { service } = makeServiceHarness({ rows, uncostedCount: 0, missingCoreOpexCount: 0 });
    const result = await service.getPnlReport(ADMIN, { from: "2026-12-01", to: "2026-12-31" });

    expect(result.branches.SG).toMatchObject({
      actual_revenue_vnd: 1000000,
      cogs_vnd: 350000,
      wastage_cost_vnd: 45000,
      operating_cost_vnd: 120000,
      marketing_cost_vnd: 200000,
      net_profit_vnd: 285000,
    });
    expect(result.branches.BL).toMatchObject({
      actual_revenue_vnd: 400000,
      cogs_vnd: 150000,
      wastage_cost_vnd: 9000,
      operating_cost_vnd: 50000,
      marketing_cost_vnd: 100000,
      net_profit_vnd: 91000,
    });
    expect(result.total).toMatchObject({
      actual_revenue_vnd: 1400000,
      cogs_vnd: 500000,
      wastage_cost_vnd: 54000,
      operating_cost_vnd: 170000,
      marketing_cost_vnd: 300000,
      net_profit_vnd: 376000,
    });
    expect(result.warnings).toEqual([]);

    const csv = buildPnlCsv(result);
    expect(csv).toContain("45000");
    expect(csv).toContain("200000");
    expect(csv).toContain("285000");
    expect(csv).toContain("376000");
  });

  it("getPnlReport: ACCOUNTANT xem được; SALE_CSKH/BRANCH_OPS/SHIPPER → AUTH-002 + audit_logs.AUTH_DENIED", async () => {
    const { service, state } = makeServiceHarness();
    await expect(service.getPnlReport(ACCOUNTANT, {})).resolves.toBeTruthy();
    expect(PNL_READ_ROLES).toContain(ROLES.ADMIN);
    expect(PNL_READ_ROLES).toContain(ROLES.ACCOUNTANT);

    for (const user of [SALE_SG, BRANCH_OPS_SG, SHIPPER_SG]) {
      const auditsBefore = state.audits.length;
      await expect(service.getPnlReport(user, {})).rejects.toThrowError(/AUTH-002/);
      expect(state.audits.length).toBe(auditsBefore + 1);
      const last = state.audits[state.audits.length - 1];
      expect(last.actionType).toBe(AUDIT_ACTIONS.AUTH_DENIED);
      expect(last.entityType).toBe("reports");
      expect(last.actorUserId).toBe(user.id);
    }
  });

  it("getPnlReport: from > to và khoảng > 366 ngày → VAL-005 trước khi gọi repository", async () => {
    const { service, reportRepository } = makeServiceHarness();
    const spy = vi.spyOn(reportRepository, "findBranchPnlRows");

    await expect(service.getPnlReport(ADMIN, { from: "2026-12-20", to: "2026-12-01" }))
      .rejects.toThrowError(/VAL-005/);
    expect(spy).not.toHaveBeenCalled();
  });

  it("escapeCsvCell + buildPnlCsv: BOM UTF-8, tiêu đề tiếng Việt, chống CSV injection", () => {
    expect(escapeCsvCell("=SUM(A1)")).toBe("'=SUM(A1)");
    expect(escapeCsvCell("+1")).toBe("'+1");
    expect(escapeCsvCell("-1")).toBe("'-1");
    expect(escapeCsvCell("@cmd")).toBe("'@cmd");
    expect(escapeCsvCell('Có "nháy"')).toBe('"Có ""nháy"""');
    expect(escapeCsvCell(60307)).toBe("60307");

    const csv = buildPnlCsv(buildReportEnvelope());
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv).toContain("Báo cáo lãi lỗ theo chi nhánh");
    expect(csv).toContain("2026-12-01 → 2026-12-19");
    expect(csv).toContain("105000");
    expect(csv).toContain("44693");
    expect(csv).toContain("60307");
    expect(csv.split("\r\n").length).toBeGreaterThan(10);
  });

  it("buildPnlPdf: sinh PDF tiếng Việt có dấu (magic %PDF-, > 1000 bytes)", async () => {
    const buffer = await buildPnlPdf(buildReportEnvelope(), ADMIN, FIXED_NOW);
    expect(Buffer.isBuffer(buffer)).toBe(true);
    expect(buffer.subarray(0, 5).toString()).toBe("%PDF-");
    expect(buffer.length).toBeGreaterThan(1000);
  });

  it("exportPnlReport: sai format → VAL-001; hợp lệ → audit_logs.REPORT_EXPORTED kèm afterValue {format, from, to}", async () => {
    const { service, state } = makeServiceHarness();

    await expect(service.exportPnlReport(ADMIN, { format: "xlsx" }))
      .rejects.toThrowError(/VAL-001/);

    const csv = await service.exportPnlReport(ACCOUNTANT, { format: "csv" });
    expect(csv.contentType).toBe("text/csv; charset=utf-8");
    expect(csv.filename).toBe("bao-cao-lai-lo-2026-12-01_2026-12-19.csv");
    expect(csv.buffer.subarray(0, 3).toString("utf8")).toContain("\uFEFF");

    const pdf = await service.exportPnlReport(ADMIN, { format: "pdf" });
    expect(pdf.contentType).toBe("application/pdf");
    expect(pdf.buffer.subarray(0, 5).toString()).toBe("%PDF-");

    expect(state.audits).toHaveLength(2);
    for (const [index, audit] of state.audits.entries()) {
      expect(audit.actionType).toBe(AUDIT_ACTIONS.REPORT_EXPORTED);
      expect(audit.branchId).toBeNull();
      expect(audit.entityType).toBe("reports");
      expect(audit.entityId).toBeNull();
      expect(audit.afterValue).toEqual({
        format: index === 0 ? "csv" : "pdf",
        from: "2026-12-01",
        to: "2026-12-19",
      });
    }
  });

  it("exportPnlReport: vai trò ngoài ADMIN/ACCOUNTANT → AUTH-002 + ghi AUTH_DENIED", async () => {
    const { service, state } = makeServiceHarness();
    await expect(service.exportPnlReport(SALE_SG, { format: "csv" }))
      .rejects.toThrowError(/AUTH-002/);
    expect(state.audits.some((a) => a.actionType === AUDIT_ACTIONS.AUTH_DENIED)).toBe(true);
  });
});