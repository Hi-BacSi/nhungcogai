/**
 * Unit test Checklist v1.6 — Phân quyền tài chính theo chi nhánh (Mức 3 · quyết định 1B–6A).
 *
 * Chỉ kiểm các luồng hỏng gây sai số liệu / lộ quyền chéo chi nhánh:
 *  - `scope.js`: chặn ACCOUNTANT ở GLOBAL hoặc 2 chi nhánh, cho phép kiêm nhiệm cùng chi nhánh.
 *  - `report.service.js`: ACCOUNTANT (SG) chỉ nhận đúng chi nhánh SG, `total: null`, cảnh báo E4 theo SG,
 *    CSV/PDF không chứa `Bảo Lộc` hay `Tổng hợp`.
 *  - `marketing-expense.service.js`: chặn phân bổ BL (`AUTH-002` + `AUTH_DENIED`), list ép `restrictToBranch`.
 *  - `operating-expense.service.js`: chặn duyệt/từ chối phiếu BL (`AUTH-002` + `AUTH_DENIED`).
 *  - `delivery.service.js`: ACCOUNTANT (SG) chỉ thấy đơn giao SG, chặn lọc đơn giao BL.
 */

import { describe, expect, it } from "vitest";

import {
  AUDIT_ACTIONS,
  ROLES,
  ROLE_SCOPE_RULES,
  SCOPE_TYPES,
} from "../../src/api/config/roles.js";
import {
  assertBranchAccess,
  resolveAllowedBranchIds,
  validateUserRoleAssignments,
} from "../../src/api/lib/scope.js";
import {
  buildPnlPdf,
  createReportService,
} from "../../src/api/services/report.service.js";
import { createMarketingExpenseService } from "../../src/api/services/marketing-expense.service.js";
import { createOperatingExpenseService } from "../../src/api/services/operating-expense.service.js";
import { createDeliveryService } from "../../src/api/services/delivery.service.js";

const ACC_SG = {
  id: 5,
  username: "ketoan.sg@local",
  full_name: "Kế toán Sài Gòn",
  assignments: [
    { role_code: ROLES.ACCOUNTANT, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 },
  ],
};

const SG_ROW = {
  branch_id: 1,
  branch_code: "SG",
  branch_name: "Sài Gòn",
  branch_status: "ACTIVE",
  actual_revenue_vnd: 500000,
  payment_count: 1,
  cogs_vnd: 100000,
  allocation_count: 1,
  wastage_cost_vnd: 10000,
  loss_count: 1,
  operating_cost_vnd: 50000,
  operating_expense_count: 1,
  marketing_cost_vnd: 60000,
  marketing_allocation_count: 1,
};

const BL_ROW = {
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
  marketing_cost_vnd: 40000,
  marketing_allocation_count: 1,
};

const FIXED_NOW = new Date("2026-12-21T06:00:00Z");

describe("Checklist v1.6 — Phân quyền tài chính theo chi nhánh (Unit)", () => {
  describe("Lõi phân quyền — scope.js & ROLE_SCOPE_RULES", () => {
    it("ACCOUNTANT bắt buộc đúng 1 chi nhánh: chặn GLOBAL, thiếu branch_id và 2 chi nhánh", () => {
      expect(ROLE_SCOPE_RULES[ROLES.ACCOUNTANT]).toEqual({
        requireGlobal: false,
        requireSingleBranch: true,
      });

      expect(
        validateUserRoleAssignments([
          { role_code: ROLES.ACCOUNTANT, scope_type: SCOPE_TYPES.GLOBAL, branch_id: null },
        ]),
      ).toBe(false);

      expect(
        validateUserRoleAssignments([
          { role_code: ROLES.ACCOUNTANT, scope_type: SCOPE_TYPES.BRANCH, branch_id: null },
        ]),
      ).toBe(false);

      expect(
        validateUserRoleAssignments([
          { role_code: ROLES.ACCOUNTANT, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 },
          { role_code: ROLES.ACCOUNTANT, scope_type: SCOPE_TYPES.BRANCH, branch_id: 2 },
        ]),
      ).toBe(false);
    });

    it("cho phép kiêm nhiệm BRANCH_OPS (SG) + ACCOUNTANT (SG) cùng 1 người dùng", () => {
      expect(
        validateUserRoleAssignments([
          { role_code: ROLES.BRANCH_OPS, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 },
          { role_code: ROLES.ACCOUNTANT, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 },
        ]),
      ).toBe(true);
    });

    it("ACCOUNTANT (SG) có quyền chi nhánh [1] và bị chặn 403 AUTH-002 khi chạm chi nhánh 2", () => {
      expect(resolveAllowedBranchIds(ACC_SG, [ROLES.ACCOUNTANT])).toEqual({
        hasAccess: true,
        isGlobal: false,
        branchIds: ["1"],
      });
      expect(() => assertBranchAccess(ACC_SG, [ROLES.ACCOUNTANT], 1)).not.toThrow();
      expect(() => assertBranchAccess(ACC_SG, [ROLES.ACCOUNTANT], 2)).toThrowError(
        expect.objectContaining({ code: "AUTH-002" }),
      );
    });
  });

  describe("UC-32 — report.service.js", () => {
    function createReportHarness() {
      const audits = [];
      const captured = [];
      const reportRepository = {
        async findBranchPnlRows({ allowedBranchIds = null }) {
          captured.push({ allowedBranchIds });
          const rows = [SG_ROW, BL_ROW];
          if (!Array.isArray(allowedBranchIds)) return rows;
          return rows.filter((row) => allowedBranchIds.includes(row.branch_id));
        },
        async countUncostedBatches({ allowedBranchIds = null } = {}) {
          if (!Array.isArray(allowedBranchIds)) return 2;
          return allowedBranchIds.includes(1) ? 1 : 0;
        },
        async countActiveBranchesMissingCoreOpex({ allowedBranchIds = null } = {}) {
          if (!Array.isArray(allowedBranchIds)) return 1;
          return allowedBranchIds.includes(1) ? 0 : 1;
        },
      };
      const service = createReportService({
        reportRepository,
        auditLogRepository: {
          async recordAuditLog(entry) {
            audits.push(entry);
          },
        },
        now: () => FIXED_NOW,
      });
      return { service, audits, captured };
    }

    it("ACCOUNTANT (SG) chỉ nhận khối SG, total === null, cảnh báo E4 chỉ tính cho SG (không có BL)", async () => {
      const { service, captured } = createReportHarness();
      const report = await service.getPnlReport(ACC_SG, {});

      expect(captured[0].allowedBranchIds).toEqual([1]);
      expect(Object.keys(report.branches)).toEqual(["SG"]);
      expect(report.branches.BL).toBeUndefined();
      expect(report.branches.SG.net_profit_vnd).toBe(280000);
      expect(report.total).toBeNull();
      // E4 chỉ tính 1 mẻ thiếu chi phí ở SG, không có cảnh báo thiếu opex của BL.
      expect(report.warnings).toHaveLength(1);
      expect(report.warnings[0].code).toBe("E4");
      expect(report.warnings[0].message).toContain("mẻ nấu thiếu chi phí");
      expect(report.warnings[0].message).not.toContain("xăng/điện");
    });

    it("ACCOUNTANT (SG) truyền branch_id = 2 → 403 AUTH-002 + ghi audit_logs.AUTH_DENIED", async () => {
      const { service, audits } = createReportHarness();
      await expect(service.getPnlReport(ACC_SG, { branch_id: 2 })).rejects.toMatchObject({
        code: "AUTH-002",
      });
      expect(audits.some((a) => a.actionType === AUDIT_ACTIONS.AUTH_DENIED)).toBe(true);
      expect(audits[audits.length - 1]).toMatchObject({
        actorUserId: ACC_SG.id,
        branchId: 2,
        entityType: "reports",
      });
    });

    it("Xuất CSV/PDF cho ACCOUNTANT (SG): chỉ có cột SG, không chứa Bảo Lộc hay Tổng hợp", async () => {
      const { service, audits } = createReportHarness();
      const csv = await service.exportPnlReport(ACC_SG, { format: "csv" });
      const text = csv.buffer.toString("utf8");

      expect(csv.contentType).toBe("text/csv; charset=utf-8");
      expect(text).toContain("Chi nhánh Sài Gòn");
      expect(text).toContain("280000");
      expect(text).not.toContain("Bảo Lộc");
      expect(text).not.toContain("Tổng hợp");
      expect(text).not.toContain("400000");

      const report = await service.getPnlReport(ACC_SG, {});
      const pdf = await buildPnlPdf(report, ACC_SG, FIXED_NOW);
      expect(Buffer.isBuffer(pdf)).toBe(true);
      expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
      expect(report.total).toBeNull();
      expect(Object.keys(report.branches)).toEqual(["SG"]);

      expect(audits.some((a) => a.actionType === AUDIT_ACTIONS.REPORT_EXPORTED)).toBe(true);
    });
  });

  describe("UC-30 — marketing-expense.service.js", () => {
    function createMarketingHarness() {
      const audits = [];
      const listCalls = [];
      const cashbookRepository = {
        async getBranchBalancesForCheck() {
          return { CASH: 1000000, BANK_TRANSFER: 1000000, total_vnd: 2000000 };
        },
        async insertCashbookEntry() {
          return { id: 99 };
        },
      };
      const marketingExpenseRepository = {
        async withTransaction(fn) {
          return fn({ tx: true });
        },
        async findBranchesByIds(ids) {
          return [
            { id: 1, code: "SG", name: "Sài Gòn", status: "ACTIVE" },
            { id: 2, code: "BL", name: "Bảo Lộc", status: "ACTIVE" },
          ].filter((b) => ids.map(Number).includes(b.id));
        },
        async listMarketingExpenses(params) {
          listCalls.push(params);
          return { data: [], total: 0, summary: { total_amount_vnd: 0, by_branch: [] } };
        },
      };
      const service = createMarketingExpenseService({
        marketingExpenseRepository,
        cashbookRepository,
        auditLogRepository: {
          async recordAuditLog(entry) {
            audits.push(entry);
          },
        },
        now: () => FIXED_NOW,
      });
      return { service, audits, listCalls };
    }

    it("ACCOUNTANT (SG) tạo khoản chi có phân bổ BL → 403 AUTH-002 + ghi AUTH_DENIED", async () => {
      const { service, audits } = createMarketingHarness();
      await expect(
        service.createMarketingExpense({
          authUser: ACC_SG,
          payload: {
            category: "ADS",
            expense_date: "2026-12-20",
            total_amount_vnd: 300000,
            funding_source: "EXTERNAL_OUT_OF_POCKET",
            payment_channel: "CASH",
            allocations: [{ branch_id: 2, allocated_amount_vnd: 300000 }],
          },
        }),
      ).rejects.toMatchObject({ code: "AUTH-002" });
      expect(audits.some((a) => a.actionType === AUDIT_ACTIONS.AUTH_DENIED)).toBe(true);
    });

    it("ACCOUNTANT (SG) xem danh sách marketing: ép branchId = 1 và restrictToBranch = true", async () => {
      const { service, listCalls } = createMarketingHarness();
      await service.listMarketingExpenses({ authUser: ACC_SG, query: {} });
      expect(listCalls[0]).toMatchObject({ branchId: 1, restrictToBranch: true });
    });

    it("ACCOUNTANT (SG) cố lọc marketing theo chi nhánh BL (branch_id=2) → 403 AUTH-002 + AUTH_DENIED", async () => {
      const { service, audits } = createMarketingHarness();
      await expect(
        service.listMarketingExpenses({ authUser: ACC_SG, query: { branchId: 2 } }),
      ).rejects.toMatchObject({ code: "AUTH-002" });
      expect(audits.some((a) => a.actionType === AUDIT_ACTIONS.AUTH_DENIED)).toBe(true);
    });
  });

  describe("UC-29 — operating-expense.service.js", () => {
    function createOperatingExpenseHarness() {
      const audits = [];
      const expenses = new Map([
        [
          10,
          {
            id: 10,
            branch_id: 1,
            category: "DELIVERY_FUEL",
            expense_date: "2026-12-20",
            amount_vnd: 100000,
            funding_source: "EXTERNAL_OUT_OF_POCKET",
            payment_channel: "CASH",
            status: "PENDING_APPROVAL",
          },
        ],
        [
          11,
          {
            id: 11,
            branch_id: 2,
            category: "DELIVERY_FUEL",
            expense_date: "2026-12-20",
            amount_vnd: 150000,
            funding_source: "EXTERNAL_OUT_OF_POCKET",
            payment_channel: "CASH",
            status: "PENDING_APPROVAL",
          },
        ],
      ]);
      const operatingExpenseRepository = {
        async withTransaction(fn) {
          return fn({ tx: true });
        },
        async findOperatingExpenseById(id) {
          return { ...expenses.get(Number(id)) };
        },
        async updateOperatingExpenseReview({ id, status }) {
          const row = expenses.get(Number(id));
          row.status = status;
          return { ...row };
        },
      };
      const cashbookRepository = {
        async getBranchBalancesForCheck() {
          return { CASH: 1000000, BANK_TRANSFER: 0, total_vnd: 1000000 };
        },
        async insertCashbookEntry() {
          return { id: 100 };
        },
      };
      const service = createOperatingExpenseService({
        operatingExpenseRepository,
        cashbookRepository,
        auditLogRepository: {
          async recordAuditLog(entry) {
            audits.push(entry);
          },
        },
        now: () => FIXED_NOW,
      });
      return { service, audits, expenses };
    }

    it("ACCOUNTANT (SG) duyệt hoặc từ chối phiếu chi vận hành thuộc Bảo Lộc → 403 AUTH-002 + AUTH_DENIED", async () => {
      const { service, audits, expenses } = createOperatingExpenseHarness();

      await expect(
        service.approveOperatingExpense({ authUser: ACC_SG, id: 11 }),
      ).rejects.toMatchObject({ code: "AUTH-002" });
      await expect(
        service.rejectOperatingExpense({
          authUser: ACC_SG,
          id: 11,
          payload: { reason: "Sai chứng từ" },
        }),
      ).rejects.toMatchObject({ code: "AUTH-002" });

      expect(expenses.get(11).status).toBe("PENDING_APPROVAL");
      expect(audits.filter((a) => a.actionType === AUDIT_ACTIONS.AUTH_DENIED).length).toBe(2);
    });

    it("ACCOUNTANT (SG) vẫn duyệt được phiếu chi vận hành thuộc chi nhánh SG", async () => {
      const { service, expenses } = createOperatingExpenseHarness();
      const res = await service.approveOperatingExpense({ authUser: ACC_SG, id: 10 });
      expect(res.status).toBe("APPROVED");
      expect(expenses.get(10).status).toBe("APPROVED");
    });
  });

  describe("UC-14 — delivery.service.js", () => {
    it("ACCOUNTANT (SG) xem danh sách giao hàng SG nhưng lọc chi nhánh BL bị chặn 403 AUTH-002 + AUTH_DENIED", async () => {
      const audits = [];
      const repoCalls = [];
      const deliveryRepository = {
        async listDeliveries(params) {
          repoCalls.push(params);
          return { rows: [], total: 0 };
        },
        async listActiveShippersByBranch() {
          return [];
        },
        async listAvailableFefoBatchesByProducts() {
          return [];
        },
      };
      const service = createDeliveryService({
        deliveryRepository,
        auditLogRepository: {
          async recordAuditLog(entry) {
            audits.push(entry);
          },
        },
      });

      const ok = await service.listDeliveries({ authUser: ACC_SG, query: { branchId: 1 } });
      expect(ok.meta.total).toBe(0);
      expect(repoCalls[0]).toMatchObject({
        branchId: 1,
        accountantBranchIds: ["1"],
        isGlobal: false,
      });

      await expect(
        service.listDeliveries({ authUser: ACC_SG, query: { branchId: 2 } }),
      ).rejects.toMatchObject({ code: "AUTH-002" });
      expect(audits.some((a) => a.actionType === AUDIT_ACTIONS.AUTH_DENIED)).toBe(true);

      // Không truyền branchId: vẫn chỉ nhận phạm vi SG (isGlobal = false, accountantBranchIds = ["1"]).
      repoCalls.length = 0;
      await service.listDeliveries({ authUser: ACC_SG, query: {} });
      expect(repoCalls[0]).toMatchObject({
        isGlobal: false,
        accountantBranchIds: ["1"],
      });
    });
  });
});
