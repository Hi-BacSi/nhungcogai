import { describe, expect, it, vi } from "vitest";

import { AUDIT_ACTIONS, ROLES, SCOPE_TYPES } from "../../src/api/config/roles.js";
import { createIngredientService } from "../../src/api/services/ingredient.service.js";

const ADMIN = {
  id: 1,
  assignments: [{ role_code: ROLES.ADMIN, scope_type: SCOPE_TYPES.GLOBAL, branch_id: null }],
};
const BRANCH_OPS_SG = {
  id: 3,
  assignments: [{ role_code: ROLES.BRANCH_OPS, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 }],
};
const ACCOUNTANT_SG = {
  id: 5,
  assignments: [{ role_code: ROLES.ACCOUNTANT, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 }],
};

function makeRepo(overrides = {}) {
  return {
    withTransaction: vi.fn(async (fn) => fn({ tx: true })),
    findBranchById: vi.fn(async () => ({ id: 1, code: "SG", name: "Sài Gòn", status: "ACTIVE" })),
    findIngredientById: vi.fn(async () => ({ id: 1, code: "DUONG", name: "Đường", unit: "kg", is_active: true })),
    countReceiptPrefix: vi.fn(async () => 0),
    insertReceipt: vi.fn(async () => 101),
    findReceiptById: vi.fn(async () => ({ id: 101, receipt_code: "PN-SG-20261224-01", branch_id: 1, ingredient_id: 1 })),
    insertMovements: vi.fn(async (rows) => rows.map((r, i) => ({ id: 201 + i, ...r }))),
    findReceiptsForUpdate: vi.fn(async () => [
      { id: 10, branch_id: 1, ingredient_id: 1, remaining_quantity: 2, unit_cost_vnd: 20000 },
      { id: 11, branch_id: 1, ingredient_id: 1, remaining_quantity: 5, unit_cost_vnd: 25000 },
    ]),
    updateReceiptRemainingBatch: vi.fn(async () => {}),
    listStockRows: vi.fn(async () => [{ branch_id: 1, ingredient_id: 1, on_hand: 7 }]),
    findLatestUnitCost: vi.fn(async () => 25000),
    ...overrides,
  };
}

function makeCashbook() {
  return { insertCashbookEntry: vi.fn(async (entry) => ({ id: 900, ...entry })) };
}

describe("UC-38 — ingredient.service (Unit)", () => {
  it("chặn SALE_CSKH/SHIPPER tạo nguyên liệu → AUTH-002", async () => {
    const repo = makeRepo();
    const service = createIngredientService({ ingredientRepository: repo });
    const sale = { id: 2, assignments: [{ role_code: ROLES.SALE_CSKH, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 }] };
    await expect(
      service.createIngredient({ authUser: sale, payload: { code: "DUONG", name: "Đường", unit: "kg" } }),
    ).rejects.toMatchObject({ code: "AUTH-002" });
  });

  it("phiếu nhập BRANCH_FUND ghi đúng 1 cashbook_entries OUT INGREDIENT_RECEIPT + audit log", async () => {
    const repo = makeRepo();
    const cashbook = makeCashbook();
    const audits = [];
    const auditLogRepository = { recordAuditLog: vi.fn(async (entry) => audits.push(entry)) };
    const service = createIngredientService({ ingredientRepository: repo, auditLogRepository, cashbookRepository: cashbook });

    const res = await service.createReceipt({
      authUser: BRANCH_OPS_SG,
      payload: {
        ingredient_id: 1,
        received_date: "2026-12-24",
        quantity_received: 5,
        unit_cost_vnd: 25000,
        funding_source: "BRANCH_FUND",
        payment_channel: "CASH",
      },
    });

    expect(res.id).toBe(101);
    expect(cashbook.insertCashbookEntry).toHaveBeenCalledTimes(1);
    expect(cashbook.insertCashbookEntry.mock.calls[0][0]).toMatchObject({
      branchId: 1,
      direction: "OUT",
      sourceType: "INGREDIENT_RECEIPT",
      sourceId: 101,
      amountVnd: 125000,
    });
    expect(repo.insertMovements).toHaveBeenCalledWith(
      [expect.objectContaining({ movementType: "RECEIPT", quantityDelta: 5 })],
      { tx: true },
    );
    expect(audits[0]).toMatchObject({
      actionType: AUDIT_ACTIONS.INGREDIENT_RECEIPT_RECORDED,
      entityType: "ingredient_receipts",
      entityId: 101,
    });
  });

  it("phiếu nhập EXTERNAL_OUT_OF_POCKET không ghi cashbook_entries", async () => {
    const repo = makeRepo();
    const cashbook = makeCashbook();
    const service = createIngredientService({ ingredientRepository: repo, cashbookRepository: cashbook });
    await service.createReceipt({
      authUser: ADMIN,
      payload: {
        branch_id: 1,
        ingredient_id: 1,
        received_date: "2026-12-24",
        quantity_received: 2,
        unit_cost_vnd: 20000,
        funding_source: "EXTERNAL_OUT_OF_POCKET",
      },
    });
    expect(cashbook.insertCashbookEntry).not.toHaveBeenCalled();
  });

  it("điều chỉnh giảm trừ FIFO lô cũ nhất trước và ghi audit", async () => {
    const repo = makeRepo();
    const audits = [];
    const auditLogRepository = { recordAuditLog: vi.fn(async (entry) => audits.push(entry)) };
    const service = createIngredientService({ ingredientRepository: repo, auditLogRepository });
    const res = await service.adjustStock({
      authUser: BRANCH_OPS_SG,
      payload: { branch_id: 1, ingredient_id: 1, actual_quantity: 4, reason: "Hao hụt đong đếm" },
    });
    expect(res.previous_on_hand).toBe(7);
    expect(res.delta).toBe(-3);
    expect(repo.updateReceiptRemainingBatch).toHaveBeenCalledWith(
      [
        { id: 10, remainingQuantity: 0 },
        { id: 11, remainingQuantity: 4 },
      ],
      { tx: true },
    );
    expect(repo.insertMovements.mock.calls[0][0].map((m) => m.quantityDelta)).toEqual([-2, -1]);
    expect(audits[0].actionType).toBe(AUDIT_ACTIONS.INGREDIENT_STOCK_ADJUSTED);
  });

  it("kiểm kê thiếu lý do → BIZ-010; vượt tồn → BIZ-027; Accountant không được ghi", async () => {
    const repo = makeRepo();
    const service = createIngredientService({ ingredientRepository: repo });
    await expect(
      service.adjustStock({ authUser: BRANCH_OPS_SG, payload: { branch_id: 1, ingredient_id: 1, actual_quantity: 5, reason: "  " } }),
    ).rejects.toMatchObject({ code: "BIZ-010" });
    const shortRepo = makeRepo({
      findReceiptsForUpdate: vi.fn(async () => [
        { id: 10, branch_id: 1, ingredient_id: 1, remaining_quantity: 2, unit_cost_vnd: 20000 },
      ]),
    });
    const shortService = createIngredientService({ ingredientRepository: shortRepo });
    await expect(
      shortService.adjustStock({ authUser: BRANCH_OPS_SG, payload: { branch_id: 1, ingredient_id: 1, actual_quantity: 4, reason: "Kiểm" } }),
    ).rejects.toMatchObject({ code: "BIZ-027" });
    await expect(
      service.adjustStock({ authUser: ACCOUNTANT_SG, payload: { branch_id: 1, ingredient_id: 1, actual_quantity: 5, reason: "Kiểm" } }),
    ).rejects.toMatchObject({ code: "AUTH-002" });
  });
});
