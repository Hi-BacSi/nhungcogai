import { describe, expect, it, vi } from "vitest";

import { AUDIT_ACTIONS, ROLES, SCOPE_TYPES } from "../../src/api/config/roles.js";
import { formatLocalDateYmd } from "../../src/api/lib/date-vn.js";
import { createIngredientService } from "../../src/api/services/ingredient.service.js";

const TODAY = formatLocalDateYmd(new Date());

const ADMIN = {
  id: 1,
  assignments: [{ role_code: ROLES.ADMIN, scope_type: SCOPE_TYPES.GLOBAL, branch_id: null }],
};
const BRANCH_OPS_SG = {
  id: 3,
  assignments: [{ role_code: ROLES.BRANCH_OPS, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 }],
};
const BRANCH_OPS_BL = {
  id: 6,
  assignments: [{ role_code: ROLES.BRANCH_OPS, scope_type: SCOPE_TYPES.BRANCH, branch_id: 2 }],
};
const ACCOUNTANT_SG = {
  id: 5,
  assignments: [{ role_code: ROLES.ACCOUNTANT, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 }],
};

function makeReceipt(overrides = {}) {
  return {
    id: 101,
    branch_id: 1,
    ingredient_id: 1,
    created_by_user_id: 3,
    receipt_code: "PN-SG-001-01",
    received_date: TODAY,
    quantity_received: 5,
    remaining_quantity: 5,
    unit_cost_vnd: 25000,
    total_cost_vnd: 125000,
    funding_source: "BRANCH_FUND",
    payment_channel: "CASH",
    note: null,
    created_at: new Date().toISOString(),
    is_within_edit_window: true,
    ...overrides,
  };
}

function makeRepo(receipt, overrides = {}) {
  let current = { ...receipt };
  return {
    stateRef: () => current,
    withTransaction: vi.fn(async (fn) => fn({ tx: true })),
    findBranchById: vi.fn(async () => ({ id: 1, code: "SG", name: "Sài Gòn", status: "ACTIVE" })),
    findIngredientById: vi.fn(async () => ({ id: 1, code: "DUONG", name: "Đường", unit: "kg", is_active: true })),
    findReceiptByIdForUpdate: vi.fn(async () => ({ ...current })),
    hasReceiptUsage: vi.fn(async () => false),
    findReceiptById: vi.fn(async () => ({ ...current })),
    updateReceipt: vi.fn(async (_id, patch) => {
      current = { ...current, ...patch };
      return 101;
    }),
    softDeleteReceipt: vi.fn(async () => {
      current = { ...current, remaining_quantity: 0, deleted_at: new Date().toISOString() };
      return 101;
    }),
    insertMovements: vi.fn(async (rows) => rows.map((r, i) => ({ id: 201 + i, ...r }))),
    ...overrides,
  };
}

function makeCashbook({ CASH = 500000, BANK_TRANSFER = 100000 } = {}) {
  return {
    getBranchBalancesForCheck: vi.fn(async () => ({ CASH, BANK_TRANSFER, total_vnd: CASH + BANK_TRANSFER })),
    insertCashbookEntry: vi.fn(async (entry) => ({ id: 900, ...entry })),
  };
}

function makeAudits() {
  const list = [];
  return { list, repo: { recordAuditLog: vi.fn(async (entry) => list.push(entry)) } };
}

describe("UC-38 Mức 2 — Sửa và xóa mềm phiếu nhập kho (Unit)", () => {
  it("sửa phiếu trong 60 phút: cập nhật số lượng, ghi ADJUSTMENT và cashbook INGREDIENT_RECEIPT_REVERSAL (source_id = null)", async () => {
    const repo = makeRepo(makeReceipt());
    const cashbook = makeCashbook({ CASH: 500000 });
    const audits = makeAudits();
    const service = createIngredientService({
      ingredientRepository: repo,
      cashbookRepository: cashbook,
      auditLogRepository: audits.repo,
    });

    // Tính tay: SL 5 -> 8 (+3 kg) * 25.000 = 200.000 đ (+75.000 đ OUT CASH); tồn còn lại 5 + 3 = 8; quỹ còn 500.000 - 75.000 = 425.000 >= 75.000.
    const res = await service.updateReceipt({
      authUser: BRANCH_OPS_SG,
      receiptId: 101,
      payload: { quantity_received: 8, note: "Bổ sung 3 kg" },
    });

    expect(res.audit_logged).toBe(true);
    expect(res.receipt.quantity_received).toBe(8);
    expect(res.receipt.remaining_quantity).toBe(8);
    expect(res.receipt.total_cost_vnd).toBe(200000);
    expect(repo.insertMovements).toHaveBeenCalledWith(
      [expect.objectContaining({ movementType: "ADJUSTMENT", quantityDelta: 3, reasonCode: "RECEIPT_UPDATED" })],
      { tx: true },
    );
    expect(cashbook.insertCashbookEntry).toHaveBeenCalledWith(
      expect.objectContaining({
        direction: "OUT",
        sourceType: "INGREDIENT_RECEIPT_REVERSAL",
        sourceId: null,
        amountVnd: 75000,
        paymentChannel: "CASH",
      }),
      { tx: true },
    );
    expect(audits.list[0].actionType).toBe(AUDIT_ACTIONS.INGREDIENT_RECEIPT_UPDATED);
  });

  it("chỉ đổi đơn giá phiếu nhập (số lượng không đổi) → không chèn dòng sổ kho mới", async () => {
    const repo = makeRepo(makeReceipt());
    const cashbook = makeCashbook({ CASH: 500000 });
    const service = createIngredientService({ ingredientRepository: repo, cashbookRepository: cashbook });

    // Tính tay: SL 5 * 30.000 = 150.000 đ (+25.000 đ OUT CASH so với 125.000 đ cũ).
    const res = await service.updateReceipt({
      authUser: ADMIN,
      receiptId: 101,
      payload: { unit_cost_vnd: 30000 },
    });

    expect(res.receipt.unit_cost_vnd).toBe(30000);
    expect(res.receipt.total_cost_vnd).toBe(150000);
    expect(repo.insertMovements).not.toHaveBeenCalled();
    expect(cashbook.insertCashbookEntry).toHaveBeenCalledWith(
      expect.objectContaining({ direction: "OUT", amountVnd: 25000, sourceId: null }),
      { tx: true },
    );
  });

  it("sau 60 phút: chỉ sửa ghi chú thành công; gửi kèm trường số liệu bị khóa → BIZ-028; xóa → BIZ-028", async () => {
    const repo = makeRepo(makeReceipt({ is_within_edit_window: false }));
    const cashbook = makeCashbook();
    const service = createIngredientService({ ingredientRepository: repo, cashbookRepository: cashbook });

    const ok = await service.updateReceipt({ authUser: ADMIN, receiptId: 101, payload: { note: "Ghi chú mới" } });
    expect(ok.receipt.note).toBe("Ghi chú mới");
    expect(repo.insertMovements).not.toHaveBeenCalled();
    expect(cashbook.insertCashbookEntry).not.toHaveBeenCalled();

    await expect(
      service.updateReceipt({ authUser: ADMIN, receiptId: 101, payload: { note: "x", quantity_received: 6 } }),
    ).rejects.toMatchObject({ code: "BIZ-028" });

    await expect(
      service.deleteReceipt({ authUser: ADMIN, receiptId: 101 }),
    ).rejects.toMatchObject({ code: "BIZ-028" });
  });

  it("lô đã xuất dùng: chặn xóa, chặn giảm dưới phần đã xuất và khóa nguyên liệu/đơn giá/ngày nhưng vẫn cho tăng số lượng", async () => {
    const repo = makeRepo(makeReceipt({ quantity_received: 5, remaining_quantity: 3 }));
    const service = createIngredientService({ ingredientRepository: repo, cashbookRepository: makeCashbook() });

    await expect(service.deleteReceipt({ authUser: ADMIN, receiptId: 101 })).rejects.toMatchObject({ code: "BIZ-027" });
    await expect(
      service.updateReceipt({ authUser: ADMIN, receiptId: 101, payload: { quantity_received: 1.9 } }),
    ).rejects.toMatchObject({ code: "BIZ-027" });
    await expect(
      service.updateReceipt({ authUser: ADMIN, receiptId: 101, payload: { unit_cost_vnd: 26000 } }),
    ).rejects.toMatchObject({ code: "BIZ-027" });
    await expect(
      service.updateReceipt({ authUser: ADMIN, receiptId: 101, payload: { received_date: TODAY } }),
    ).resolves.toMatchObject({ audit_logged: true });
    await expect(
      service.updateReceipt({ authUser: ADMIN, receiptId: 101, payload: { quantity_received: 7 } }),
    ).resolves.toMatchObject({ receipt: expect.objectContaining({ quantity_received: 7, remaining_quantity: 5 }) });
  });

  it("sửa phát sinh OUT vượt số dư kênh → BIZ-015; BRANCH_OPS sai chi nhánh hoặc Kế toán → AUTH-002", async () => {
    const repo = makeRepo(makeReceipt({ funding_source: "EXTERNAL_OUT_OF_POCKET", payment_channel: "BANK_TRANSFER" }));
    const cashbook = makeCashbook({ BANK_TRANSFER: 100000 });
    const audits = makeAudits();
    const service = createIngredientService({
      ingredientRepository: repo,
      cashbookRepository: cashbook,
      auditLogRepository: audits.repo,
    });

    await expect(
      service.updateReceipt({ authUser: ADMIN, receiptId: 101, payload: { funding_source: "BRANCH_FUND" } }),
    ).rejects.toMatchObject({ code: "BIZ-015" });
    await expect(
      service.updateReceipt({ authUser: BRANCH_OPS_BL, receiptId: 101, payload: { note: "x" } }),
    ).rejects.toMatchObject({ code: "AUTH-002" });
    await expect(
      service.updateReceipt({ authUser: ACCOUNTANT_SG, receiptId: 101, payload: { note: "x" } }),
    ).rejects.toMatchObject({ code: "AUTH-002" });
    expect(audits.list.filter((a) => a.actionType === AUDIT_ACTIONS.AUTH_DENIED).length).toBe(2);
  });

  it("xóa mềm trong 60 phút khi chưa xuất dùng: giữ dòng cũ, hoàn kho RECEIPT_DELETED và hoàn quỹ IN nếu BRANCH_FUND", async () => {
    const repo = makeRepo(makeReceipt());
    const cashbook = makeCashbook();
    const audits = makeAudits();
    const service = createIngredientService({
      ingredientRepository: repo,
      cashbookRepository: cashbook,
      auditLogRepository: audits.repo,
    });

    const res = await service.deleteReceipt({ authUser: BRANCH_OPS_SG, receiptId: 101 });
    expect(res).toMatchObject({ deleted: true, id: 101, receipt_code: "PN-SG-001-01", reversed_cashbook_entry_id: 900 });
    expect(repo.softDeleteReceipt).toHaveBeenCalledWith(101, { tx: true });
    expect(repo.insertMovements).toHaveBeenCalledWith(
      [expect.objectContaining({ movementType: "ADJUSTMENT", quantityDelta: -5, reasonCode: "RECEIPT_DELETED" })],
      { tx: true },
    );
    expect(cashbook.insertCashbookEntry).toHaveBeenCalledWith(
      expect.objectContaining({ direction: "IN", sourceType: "INGREDIENT_RECEIPT_REVERSAL", sourceId: null, amountVnd: 125000 }),
      { tx: true },
    );
    expect(audits.list[0].actionType).toBe(AUDIT_ACTIONS.INGREDIENT_RECEIPT_DELETED);
  });
});
