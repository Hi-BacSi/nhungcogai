/**
 * Unit test UC-31 — cashbook.service.js (Sổ quỹ & Nộp tiền thu hộ).
 *
 * Đáp án tính tay chốt trước khi viết test:
 *  - TC-123: quỹ đầu kỳ 500.000 đ + thu đơn 90.000 đ − chi nguyên liệu 250.000 đ = 340.000 đ.
 *  - TC-126: đã thu 350.000 đ, nộp 300.000 đ → lệch 50.000 đ (variance_vnd = -50.000) bắt buộc giải trình.
 */

import { describe, it, expect, vi } from "vitest";

import { AUDIT_ACTIONS, ROLES, SCOPE_TYPES } from "../../src/api/config/roles.js";
import {
  createCashbookService,
  normalizeCashbookDateRange,
} from "../../src/api/services/cashbook.service.js";
import { formatLocalDateYmd, addDaysToYmd } from "../../src/api/lib/date-vn.js";

function makeAuthUser(roleCode, { id = 1, branchId = null, scopeType = null } = {}) {
  const isGlobal = roleCode === ROLES.ADMIN || roleCode === ROLES.ACCOUNTANT;
  return {
    id,
    full_name: `User ${roleCode}`,
    assignments: [
      {
        role_code: roleCode,
        scope_type: scopeType ?? (isGlobal ? SCOPE_TYPES.GLOBAL : SCOPE_TYPES.BRANCH),
        branch_id: isGlobal ? null : branchId,
      },
    ],
  };
}

describe("UC-31 cashbook.service — unit", () => {
  it("normalizeCashbookDateRange: mặc định đầu tháng → hôm nay và chặn from > to hoặc > 366 ngày (VAL-005)", () => {
    const fixedNow = new Date("2026-12-21T06:00:00Z");
    const monthDefault = normalizeCashbookDateRange(null, null, { defaultMode: "month_start", now: fixedNow });
    expect(monthDefault).toEqual({ from: "2026-12-01", to: "2026-12-21" });

    const codDefault = normalizeCashbookDateRange(null, null, { defaultMode: "last_30_days", now: fixedNow });
    expect(codDefault).toEqual({ from: "2026-11-21", to: "2026-12-21" });

    expect(() =>
      normalizeCashbookDateRange("2026-12-21", "2026-12-01", { defaultMode: "month_start", now: fixedNow }),
    ).toThrowError(expect.objectContaining({ code: "VAL-005" }));

    expect(() =>
      normalizeCashbookDateRange("2025-01-01", "2026-12-21", { defaultMode: "month_start", now: fixedNow }),
    ).toThrowError(expect.objectContaining({ code: "VAL-005" }));
  });

  it("E6 / TC-124: SALE_CSKH và SHIPPER gọi getSummary/listEntries → 403 AUTH-002 kèm ghi AUTH_DENIED", async () => {
    const cashbookRepository = { getCashbookSummary: vi.fn(), listCashbookEntries: vi.fn() };
    const audits = [];
    const auditLogRepository = {
      recordAuditLog: vi.fn(async (entry) => audits.push(entry)),
    };
    const service = createCashbookService({ cashbookRepository, auditLogRepository });

    const sale = makeAuthUser(ROLES.SALE_CSKH, { id: 2, branchId: 1 });
    const shipper = makeAuthUser(ROLES.SHIPPER, { id: 4, branchId: 1 });

    await expect(service.getSummary({ authUser: sale, query: {} })).rejects.toMatchObject({
      code: "AUTH-002",
    });
    await expect(service.listEntries({ authUser: shipper, query: {} })).rejects.toMatchObject({
      code: "AUTH-002",
    });
    expect(cashbookRepository.getCashbookSummary).not.toHaveBeenCalled();
    expect(audits.length).toBe(2);
    expect(audits[0]).toMatchObject({
      actorUserId: 2,
      actionType: AUDIT_ACTIONS.AUTH_DENIED,
      entityType: "cashbook_entries",
    });
  });

  it("E6 / TC-124: BRANCH_OPS Sài Gòn mở quỹ Bảo Lộc → 403 AUTH-002 + AUTH_DENIED", async () => {
    const cashbookRepository = { getCashbookSummary: vi.fn() };
    const audits = [];
    const auditLogRepository = {
      recordAuditLog: vi.fn(async (entry) => audits.push(entry)),
    };
    const service = createCashbookService({ cashbookRepository, auditLogRepository });
    const bepSg = makeAuthUser(ROLES.BRANCH_OPS, { id: 3, branchId: 1 });

    await expect(
      service.getSummary({ authUser: bepSg, query: { branchId: 2 } }),
    ).rejects.toMatchObject({ code: "AUTH-002" });
    expect(audits[0]).toMatchObject({
      actorUserId: 3,
      branchId: 2,
      actionType: AUDIT_ACTIONS.AUTH_DENIED,
    });
  });

  it("E8 / TC-125: SHIPPER xem phiếu thu hộ của shipper khác → 403 AUTH-002 + AUTH_DENIED", async () => {
    const cashbookRepository = { listCodRemittances: vi.fn() };
    const audits = [];
    const auditLogRepository = {
      recordAuditLog: vi.fn(async (entry) => audits.push(entry)),
    };
    const service = createCashbookService({ cashbookRepository, auditLogRepository });
    const shipper = makeAuthUser(ROLES.SHIPPER, { id: 4, branchId: 1 });

    await expect(
      service.listCodRemittances({ authUser: shipper, query: { shipperUserId: 99 } }),
    ).rejects.toMatchObject({ code: "AUTH-002" });
    expect(cashbookRepository.listCodRemittances).not.toHaveBeenCalled();
    expect(audits[0]).toMatchObject({
      actorUserId: 4,
      actionType: AUDIT_ACTIONS.AUTH_DENIED,
      entityType: "cod_remittances",
    });
  });

  it("E3: recordCodRemittance validate số tiền nộp <= 0 (VAL-003) TRƯỚC khi mở transaction", async () => {
    const cashbookRepository = { withTransaction: vi.fn() };
    const service = createCashbookService({ cashbookRepository });
    const shipper = makeAuthUser(ROLES.SHIPPER, { id: 4, branchId: 1 });

    await expect(
      service.recordCodRemittance({
        authUser: shipper,
        payload: { payment_channel: "CASH", remitted_amount_vnd: 0 },
      }),
    ).rejects.toMatchObject({ code: "VAL-003" });

    await expect(
      service.recordCodRemittance({
        authUser: shipper,
        payload: { payment_channel: "CASH", remitted_amount_vnd: -50000 },
      }),
    ).rejects.toMatchObject({ code: "VAL-003" });

    expect(cashbookRepository.withTransaction).not.toHaveBeenCalled();
  });

  it("TC-126 / E4: shipper đã thu 350.000 đ, nộp 300.000 đ (lệch 50.000 đ) thiếu ghi chú → 422 BIZ-010", async () => {
    const cashbookRepository = {
      withTransaction: vi.fn(async (fn) => fn({ tx: true })),
      findBranchById: vi.fn(async () => ({ id: 1, code: "SG", name: "Sài Gòn", status: "ACTIVE" })),
      getShipperPendingCodByChannel: vi.fn(async () => ({
        CASH: 350000,
        BANK_TRANSFER: 0,
        total_vnd: 350000,
      })),
      insertCodRemittance: vi.fn(),
    };
    const service = createCashbookService({ cashbookRepository });
    const shipper = makeAuthUser(ROLES.SHIPPER, { id: 4, branchId: 1 });

    await expect(
      service.recordCodRemittance({
        authUser: shipper,
        payload: { payment_channel: "CASH", remitted_amount_vnd: 300000, note: "   " },
      }),
    ).rejects.toMatchObject({
      code: "BIZ-010",
      details: [
        expect.objectContaining({
          field: "note",
          expected_amount_vnd: 350000,
          variance_vnd: -50000,
        }),
      ],
    });
    expect(cashbookRepository.insertCodRemittance).not.toHaveBeenCalled();
  });

  it("TC-126 / E4: shipper đã thu 350.000 đ, nộp 300.000 đ kèm ghi chú → ghi cod_remittances + audit COD_REMITTANCE_RECORDED", async () => {
    const client = { tx: true };
    const audits = [];
    const cashbookRepository = {
      withTransaction: vi.fn(async (fn) => fn(client)),
      findBranchById: vi.fn(async () => ({ id: 1, code: "SG", name: "Sài Gòn", status: "ACTIVE" })),
      getShipperPendingCodByChannel: vi.fn(async () => ({
        CASH: 350000,
        BANK_TRANSFER: 0,
        total_vnd: 350000,
      })),
      insertCodRemittance: vi.fn(async (row) => ({
        id: 77,
        branch_id: row.branchId,
        shipper_user_id: row.shipperUserId,
        recorded_by_user_id: row.recordedByUserId,
        payment_channel: row.paymentChannel,
        expected_amount_vnd: row.expectedAmountVnd,
        remitted_amount_vnd: row.remittedAmountVnd,
        variance_vnd: row.remittedAmountVnd - row.expectedAmountVnd,
        note: row.note ?? null,
        remitted_at: "2026-12-21T06:00:00Z",
      })),
    };
    const auditLogRepository = {
      recordAuditLog: vi.fn(async (entry) => audits.push(entry)),
    };
    const service = createCashbookService({ cashbookRepository, auditLogRepository });
    const shipper = makeAuthUser(ROLES.SHIPPER, { id: 4, branchId: 1 });

    const created = await service.recordCodRemittance({
      authUser: shipper,
      payload: {
        payment_channel: "CASH",
        remitted_amount_vnd: 300000,
        note: "Thiếu 50.000 đ hẹn nộp bù ca sau",
      },
    });

    expect(created.expected_amount_vnd).toBe(350000);
    expect(created.remitted_amount_vnd).toBe(300000);
    expect(created.variance_vnd).toBe(-50000);
    expect(cashbookRepository.insertCodRemittance).toHaveBeenCalledWith(
      expect.objectContaining({
        branchId: 1,
        shipperUserId: 4,
        recordedByUserId: 4,
        expectedAmountVnd: 350000,
        remittedAmountVnd: 300000,
      }),
      client,
    );
    expect(audits[0]).toMatchObject({
      actorUserId: 4,
      branchId: 1,
      actionType: AUDIT_ACTIONS.COD_REMITTANCE_RECORDED,
      entityType: "cod_remittances",
      entityId: 77,
    });
  });

  it("Khớp đủ tiền nộp không cần ghi chú vẫn ghi nhận thành công", async () => {
    const cashbookRepository = {
      withTransaction: vi.fn(async (fn) => fn({ tx: true })),
      findBranchById: vi.fn(async () => ({ id: 1, code: "SG", name: "Sài Gòn", status: "ACTIVE" })),
      getShipperPendingCodByChannel: vi.fn(async () => ({
        CASH: 0,
        BANK_TRANSFER: 200000,
        total_vnd: 200000,
      })),
      insertCodRemittance: vi.fn(async (row) => ({
        id: 78,
        branch_id: row.branchId,
        shipper_user_id: row.shipperUserId,
        recorded_by_user_id: row.recordedByUserId,
        payment_channel: row.paymentChannel,
        expected_amount_vnd: row.expectedAmountVnd,
        remitted_amount_vnd: row.remittedAmountVnd,
        variance_vnd: row.remittedAmountVnd - row.expectedAmountVnd,
        note: row.note ?? null,
        remitted_at: "2026-12-21T06:05:00Z",
      })),
    };
    const service = createCashbookService({ cashbookRepository });
    const shipper = makeAuthUser(ROLES.SHIPPER, { id: 4, branchId: 1 });

    const created = await service.recordCodRemittance({
      authUser: shipper,
      payload: { payment_channel: "BANK_TRANSFER", remitted_amount_vnd: 200000 },
    });
    expect(created.variance_vnd).toBe(0);
    expect(created.note).toBeNull();
  });

  it("ADMIN nộp hộ shipper khác qua shipper_user_id tùy chọn; SHIPPER truyền shipper_user_id khác → 403 AUTH-002", async () => {
    const cashbookRepository = {
      withTransaction: vi.fn(async (fn) => fn({ tx: true })),
      findBranchById: vi.fn(async () => ({ id: 1, code: "SG", name: "Sài Gòn", status: "ACTIVE" })),
      getShipperPendingCodByChannel: vi.fn(async () => ({ CASH: 100000, BANK_TRANSFER: 0, total_vnd: 100000 })),
      insertCodRemittance: vi.fn(async (row) => ({
        id: 79,
        branch_id: row.branchId,
        shipper_user_id: row.shipperUserId,
        recorded_by_user_id: row.recordedByUserId,
        payment_channel: row.paymentChannel,
        expected_amount_vnd: row.expectedAmountVnd,
        remitted_amount_vnd: row.remittedAmountVnd,
        variance_vnd: row.remittedAmountVnd - row.expectedAmountVnd,
        note: row.note ?? null,
        remitted_at: "2026-12-21T06:06:00Z",
      })),
    };
    const audits = [];
    const auditLogRepository = {
      recordAuditLog: vi.fn(async (entry) => audits.push(entry)),
    };
    const service = createCashbookService({ cashbookRepository, auditLogRepository });

    const admin = makeAuthUser(ROLES.ADMIN, { id: 1 });
    const created = await service.recordCodRemittance({
      authUser: admin,
      payload: {
        branch_id: 1,
        shipper_user_id: 4,
        payment_channel: "CASH",
        remitted_amount_vnd: 100000,
      },
    });
    expect(created.shipper_user_id).toBe(4);
    expect(created.recorded_by_user_id).toBe(1);

    const shipper = makeAuthUser(ROLES.SHIPPER, { id: 4, branchId: 1 });
    await expect(
      service.recordCodRemittance({
        authUser: shipper,
        payload: {
          branch_id: 1,
          shipper_user_id: 5,
          payment_channel: "CASH",
          remitted_amount_vnd: 100000,
        },
      }),
    ).rejects.toMatchObject({ code: "AUTH-002" });
    expect(audits.some((a) => a.actionType === AUDIT_ACTIONS.AUTH_DENIED)).toBe(true);
  });

  it("E5: SHIPPER nộp tiền cho chi nhánh không phải chi nhánh làm việc → 403 AUTH-002 + AUTH_DENIED", async () => {
    const cashbookRepository = { withTransaction: vi.fn() };
    const audits = [];
    const auditLogRepository = {
      recordAuditLog: vi.fn(async (entry) => audits.push(entry)),
    };
    const service = createCashbookService({ cashbookRepository, auditLogRepository });
    const shipperSg = makeAuthUser(ROLES.SHIPPER, { id: 4, branchId: 1 });

    await expect(
      service.recordCodRemittance({
        authUser: shipperSg,
        payload: { branch_id: 2, payment_channel: "CASH", remitted_amount_vnd: 100000 },
      }),
    ).rejects.toMatchObject({ code: "AUTH-002" });
    expect(cashbookRepository.withTransaction).not.toHaveBeenCalled();
    expect(audits[0]).toMatchObject({
      actorUserId: 4,
      branchId: 2,
      actionType: AUDIT_ACTIONS.AUTH_DENIED,
      entityType: "cod_remittances",
    });
  });

  it("Hỏng ghi audit_logs trong transaction → rollback toàn bộ (không để lại phiếu nộp mồ côi)", async () => {
    const committed = [];
    const cashbookRepository = {
      withTransaction: vi.fn(async (fn) => {
        const pending = [];
        const res = await fn({ tx: true });
        committed.push(...pending);
        return res;
      }),
      findBranchById: vi.fn(async () => ({ id: 1, code: "SG", name: "Sài Gòn", status: "ACTIVE" })),
      getShipperPendingCodByChannel: vi.fn(async () => ({ CASH: 350000, BANK_TRANSFER: 0, total_vnd: 350000 })),
      insertCodRemittance: vi.fn(async (row) => ({ id: 88, ...row, variance_vnd: -50000 })),
    };
    const auditLogRepository = {
      recordAuditLog: vi.fn(async () => {
        throw new Error("DB audit failure");
      }),
    };
    const service = createCashbookService({ cashbookRepository, auditLogRepository });
    const shipper = makeAuthUser(ROLES.SHIPPER, { id: 4, branchId: 1 });

    await expect(
      service.recordCodRemittance({
        authUser: shipper,
        payload: { payment_channel: "CASH", remitted_amount_vnd: 300000, note: "Lệch 50k" },
      }),
    ).rejects.toThrow("DB audit failure");
    expect(committed).toHaveLength(0);
  });

  it("E7: rejectManualBalanceEdit ghi AUTH_DENIED và ném 403 AUTH-002", async () => {
    const audits = [];
    const auditLogRepository = {
      recordAuditLog: vi.fn(async (entry) => audits.push(entry)),
    };
    const service = createCashbookService({
      cashbookRepository: {},
      auditLogRepository,
    });

    await expect(
      service.rejectManualBalanceEdit({
        authUser: makeAuthUser(ROLES.ADMIN, { id: 1 }),
        targetBranchId: 1,
      }),
    ).rejects.toMatchObject({ code: "AUTH-002" });
    expect(audits[0]).toMatchObject({
      actorUserId: 1,
      branchId: 1,
      actionType: AUDIT_ACTIONS.AUTH_DENIED,
      entityType: "cashbook_entries",
    });
  });

  it("Chống gửi đúp khi có kèm note: phiếu nộp trùng trong cửa sổ ngắn → 409 BIZ-015 (DUPLICATE_REMITTANCE)", async () => {
    const cashbookRepository = {
      withTransaction: vi.fn(async (fn) => fn({ tx: true })),
      findBranchById: vi.fn(async () => ({ id: 1, code: "SG", name: "Sài Gòn", status: "ACTIVE" })),
      findRecentDuplicateCodRemittance: vi.fn(async () => ({
        id: 99,
        remitted_at: "2026-12-21T06:10:00Z",
      })),
      getShipperPendingCodByChannel: vi.fn(),
      insertCodRemittance: vi.fn(),
    };
    const service = createCashbookService({ cashbookRepository });
    const shipper = makeAuthUser(ROLES.SHIPPER, { id: 4, branchId: 1 });

    await expect(
      service.recordCodRemittance({
        authUser: shipper,
        payload: {
          payment_channel: "CASH",
          remitted_amount_vnd: 300000,
          note: "Thiếu 50.000 đ hẹn nộp bù ca sau",
        },
      }),
    ).rejects.toMatchObject({
      code: "BIZ-015",
      details: [
        expect.objectContaining({
          field: "remitted_amount_vnd",
          issue: "DUPLICATE_REMITTANCE",
          duplicate_id: 99,
        }),
      ],
    });
    expect(cashbookRepository.insertCodRemittance).not.toHaveBeenCalled();
  });
});

describe("UC-31 Mức 2: Nhập số dư đầu kỳ / bù trừ sổ quỹ (recordOpeningBalance)", () => {
  it("201: ADMIN nhập IN đầu kỳ và OUT bù trừ nhiều lần trên chi nhánh NOT_OPENED — số dư sau khớp tính tay và ghi audit CASHBOOK_OPENING_BALANCE", async () => {
    // Tính tay: ban đầu CASH = 0, BANK = 100.000
    // Lần 1 IN CASH 500.000 -> CASH = 500.000, BANK = 100.000, tổng = 600.000
    // Lần 2 OUT CASH 150.000 -> CASH = 350.000, BANK = 100.000, tổng = 450.000
    const client = { tx: true };
    let balances = { CASH: 0, BANK_TRANSFER: 100000, total_vnd: 100000 };
    const audits = [];
    const inserted = [];
    let seq = 0;
    const cashbookRepository = {
      withTransaction: vi.fn(async (fn) => fn(client)),
      findBranchById: vi.fn(async () => ({ id: 2, code: "BL", name: "Bảo Lộc", status: "NOT_OPENED" })),
      findRecentDuplicateOpeningBalance: vi.fn(async () => null),
      getBranchBalancesForCheck: vi.fn(async () => balances),
      insertCashbookEntry: vi.fn(async (row) => {
        seq += 1;
        const entry = {
          id: seq,
          branch_id: row.branchId,
          created_by_user_id: row.createdByUserId,
          direction: row.direction,
          payment_channel: row.paymentChannel,
          source_type: row.sourceType,
          source_id: row.sourceId,
          amount_vnd: row.amountVnd,
          occurred_at: row.occurredAt ?? "2026-12-29T12:00:00+07:00",
          note: row.note,
          created_at: "2026-12-29T12:00:00+07:00",
        };
        inserted.push(entry);
        const delta = row.direction === "IN" ? row.amountVnd : -row.amountVnd;
        balances = {
          CASH: row.paymentChannel === "CASH" ? balances.CASH + delta : balances.CASH,
          BANK_TRANSFER: row.paymentChannel === "BANK_TRANSFER" ? balances.BANK_TRANSFER + delta : balances.BANK_TRANSFER,
          total_vnd: balances.total_vnd + delta,
        };
        return entry;
      }),
    };
    const auditLogRepository = {
      recordAuditLog: vi.fn(async (entry) => audits.push(entry)),
    };
    const service = createCashbookService({ cashbookRepository, auditLogRepository });
    const admin = makeAuthUser(ROLES.ADMIN, { id: 1 });
    const today = formatLocalDateYmd();

    const first = await service.recordOpeningBalance({
      authUser: admin,
      payload: {
        branch_id: 2,
        payment_channel: "CASH",
        direction: "IN",
        amount_vnd: 500000,
        occurred_at: today,
        note: "  Số dư đầu kỳ quỹ tiền mặt  ",
      },
    });
    expect(first.balances_after).toEqual({ CASH: 500000, BANK_TRANSFER: 100000, total_vnd: 600000 });
    expect(first.source_type).toBe("OPENING_BALANCE");
    expect(first.source_id).toBeNull();
    expect(first.note).toBe("Số dư đầu kỳ quỹ tiền mặt");

    const second = await service.recordOpeningBalance({
      authUser: admin,
      payload: {
        branch_id: 2,
        payment_channel: "CASH",
        direction: "OUT",
        amount_vnd: 150000,
        occurred_at: today,
        note: "Bù trừ gõ nhầm",
      },
    });
    expect(second.balances_after).toEqual({ CASH: 350000, BANK_TRANSFER: 100000, total_vnd: 450000 });
    expect(cashbookRepository.findBranchById).toHaveBeenCalledWith(2, client, { forUpdate: true });
    expect(inserted).toHaveLength(2);
    expect(audits).toHaveLength(2);
    expect(audits[0]).toMatchObject({
      actorUserId: 1,
      branchId: 2,
      actionType: AUDIT_ACTIONS.CASHBOOK_OPENING_BALANCE,
      entityType: "cashbook_entries",
      entityId: 1,
      reason: "Số dư đầu kỳ quỹ tiền mặt",
    });
    expect(audits[1].afterValue.balances).toEqual({ CASH: 350000, BANK_TRANSFER: 100000, total_vnd: 450000 });
  });

  it("403 AUTH-002 + AUTH_DENIED cho cả 4 vai trò khác ADMIN (ACCOUNTANT, BRANCH_OPS, SHIPPER, SALE_CSKH)", async () => {
    const cashbookRepository = { withTransaction: vi.fn() };
    const audits = [];
    const auditLogRepository = { recordAuditLog: vi.fn(async (e) => audits.push(e)) };
    const service = createCashbookService({ cashbookRepository, auditLogRepository });
    const payload = { branch_id: 1, payment_channel: "CASH", direction: "IN", amount_vnd: 100000, note: "Đầu kỳ" };

    for (const [idx, role] of [ROLES.ACCOUNTANT, ROLES.BRANCH_OPS, ROLES.SHIPPER, ROLES.SALE_CSKH].entries()) {
      const user = makeAuthUser(role, { id: idx + 10, branchId: 1 });
      await expect(service.recordOpeningBalance({ authUser: user, payload })).rejects.toMatchObject({ code: "AUTH-002" });
    }
    expect(cashbookRepository.withTransaction).not.toHaveBeenCalled();
    expect(audits).toHaveLength(4);
    expect(audits.every((a) => a.actionType === AUDIT_ACTIONS.AUTH_DENIED && a.entityType === "cashbook_entries")).toBe(true);
  });

  it("409 BIZ-003 khi chi nhánh PAUSED; 404 APP-002 khi chi nhánh không tồn tại", async () => {
    const servicePaused = createCashbookService({
      cashbookRepository: {
        withTransaction: vi.fn(async (fn) => fn({ tx: true })),
        findBranchById: vi.fn(async () => ({ id: 4, code: "PS", name: "Tạm ngưng", status: "PAUSED" })),
      },
    });
    await expect(
      servicePaused.recordOpeningBalance({
        authUser: makeAuthUser(ROLES.ADMIN, { id: 1 }),
        payload: { branch_id: 4, payment_channel: "CASH", direction: "IN", amount_vnd: 100000, note: "Thử" },
      }),
    ).rejects.toMatchObject({ code: "BIZ-003" });

    const serviceMissing = createCashbookService({
      cashbookRepository: {
        withTransaction: vi.fn(async (fn) => fn({ tx: true })),
        findBranchById: vi.fn(async () => null),
      },
    });
    await expect(
      serviceMissing.recordOpeningBalance({
        authUser: makeAuthUser(ROLES.ADMIN, { id: 1 }),
        payload: { branch_id: 999, payment_channel: "CASH", direction: "IN", amount_vnd: 100000, note: "Thử" },
      }),
    ).rejects.toMatchObject({ code: "APP-002" });
  });

  it("409 BIZ-015 khi OUT vượt số dư đúng kênh và khi gửi trùng trong cửa sổ 10s", async () => {
    // Số dư: CASH = 100.000, BANK_TRANSFER = 500.000; OUT CASH 200.000 phải bị chặn dù tổng quỹ 600.000
    const serviceOver = createCashbookService({
      cashbookRepository: {
        withTransaction: vi.fn(async (fn) => fn({ tx: true })),
        findBranchById: vi.fn(async () => ({ id: 1, code: "SG", name: "Sài Gòn", status: "ACTIVE" })),
        findRecentDuplicateOpeningBalance: vi.fn(async () => null),
        getBranchBalancesForCheck: vi.fn(async () => ({ CASH: 100000, BANK_TRANSFER: 500000, total_vnd: 600000 })),
        insertCashbookEntry: vi.fn(),
      },
    });
    await expect(
      serviceOver.recordOpeningBalance({
        authUser: makeAuthUser(ROLES.ADMIN, { id: 1 }),
        payload: { branch_id: 1, payment_channel: "CASH", direction: "OUT", amount_vnd: 200000, note: "Bù trừ" },
      }),
    ).rejects.toMatchObject({
      code: "BIZ-015",
      details: [expect.objectContaining({ field: "amount_vnd", issue: "INSUFFICIENT_CHANNEL_BALANCE", available_vnd: 100000 })],
    });

    const serviceDup = createCashbookService({
      cashbookRepository: {
        withTransaction: vi.fn(async (fn) => fn({ tx: true })),
        findBranchById: vi.fn(async () => ({ id: 1, code: "SG", name: "Sài Gòn", status: "ACTIVE" })),
        findRecentDuplicateOpeningBalance: vi.fn(async () => ({ id: 88, created_at: "2026-12-29T12:00:00Z" })),
        getBranchBalancesForCheck: vi.fn(),
        insertCashbookEntry: vi.fn(),
      },
    });
    await expect(
      serviceDup.recordOpeningBalance({
        authUser: makeAuthUser(ROLES.ADMIN, { id: 1 }),
        payload: { branch_id: 1, payment_channel: "CASH", direction: "IN", amount_vnd: 100000, note: "Bấm đúp" },
      }),
    ).rejects.toMatchObject({
      code: "BIZ-015",
      details: [expect.objectContaining({ field: "amount_vnd", issue: "DUPLICATE_OPENING_BALANCE" })],
    });
  });

  it("422 VAL-003 (amount <= 0), 422 VAL-004 (occurred_at tương lai theo VN), 422 BIZ-010 (note rỗng/toàn khoảng trắng) — chặn TRƯỚC transaction", async () => {
    const cashbookRepository = { withTransaction: vi.fn() };
    const service = createCashbookService({ cashbookRepository });
    const admin = makeAuthUser(ROLES.ADMIN, { id: 1 });
    const base = { branch_id: 1, payment_channel: "CASH", direction: "IN", note: "Lý do hợp lệ" };

    await expect(
      service.recordOpeningBalance({ authUser: admin, payload: { ...base, amount_vnd: 0 } }),
    ).rejects.toMatchObject({ code: "VAL-003" });
    await expect(
      service.recordOpeningBalance({ authUser: admin, payload: { ...base, amount_vnd: -5000 } }),
    ).rejects.toMatchObject({ code: "VAL-003" });

    const futureDate = addDaysToYmd(formatLocalDateYmd(), 1);
    await expect(
      service.recordOpeningBalance({ authUser: admin, payload: { ...base, amount_vnd: 100000, occurred_at: futureDate } }),
    ).rejects.toMatchObject({ code: "VAL-004" });

    await expect(
      service.recordOpeningBalance({ authUser: admin, payload: { ...base, amount_vnd: 100000, note: "" } }),
    ).rejects.toMatchObject({ code: "BIZ-010" });
    await expect(
      service.recordOpeningBalance({ authUser: admin, payload: { ...base, amount_vnd: 100000, note: "   \t  " } }),
    ).rejects.toMatchObject({ code: "BIZ-010" });

    expect(cashbookRepository.withTransaction).not.toHaveBeenCalled();
  });
});
