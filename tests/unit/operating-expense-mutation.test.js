/**
 * Unit test UC-29 Mức 2 — Sửa / Xóa mềm phiếu chi vận hành (operating-expense-mutation.helper.js).
 *
 * Đáp án tính tay chốt trước khi viết test:
 *  - Quỹ CASH đầu kỳ 500.000 đ, phiếu APPROVED dùng BRANCH_FUND CASH 150.000 đ → số dư CASH 350.000 đ.
 *  - Sửa cùng kênh giảm xuống 100.000 đ → hoàn IN 50.000 đ → CASH 400.000 đ.
 *  - Sửa cùng kênh tăng lên 300.000 đ → ghi OUT 200.000 đ → CASH 200.000 đ.
 *  - Đổi kênh CASH → BANK_TRANSFER (300.000 đ): IN 300.000 CASH (→ 500.000) + OUT 300.000 BANK_TRANSFER (→ 200.000).
 *  - Đổi nguồn BRANCH_FUND → EXTERNAL_OUT_OF_POCKET: IN 300.000 BANK_TRANSFER (→ 500.000).
 *  - Xóa mềm phiếu APPROVED nguồn BRANCH_FUND: hoàn IN đúng kênh hiện tại, source_id = null.
 */

import { describe, it, expect } from "vitest";

import { AUDIT_ACTIONS, ROLES, SCOPE_TYPES } from "../../src/api/config/roles.js";
import { formatLocalDateYmd } from "../../src/api/lib/date-vn.js";
import {
  buildExpenseCashbookAdjustments,
  deleteOperatingExpenseFlow,
  mergeAndValidateExpensePatch,
  updateOperatingExpenseFlow,
} from "../../src/api/services/operating-expense-mutation.helper.js";
import { createOperatingExpenseService } from "../../src/api/services/operating-expense.service.js";

const TODAY = formatLocalDateYmd(new Date());
const TOMORROW = formatLocalDateYmd(new Date(Date.now() + 86400000));

function makeExpense(overrides = {}) {
  return {
    id: 1,
    branch_id: 1,
    created_by_user_id: 3,
    reviewed_by_user_id: 5,
    category: "DELIVERY_FUEL",
    expense_date: TODAY,
    amount_vnd: 150000,
    funding_source: "BRANCH_FUND",
    payment_channel: "CASH",
    status: "APPROVED",
    note: "Phiếu gốc",
    rejection_reason: null,
    ...overrides,
  };
}

function createHarness({ balances = { CASH: 350000, BANK_TRANSFER: 500000 }, lockedErrors = false } = {}) {
  const state = {
    expenses: [makeExpense()],
    cashbook: [
      {
        id: 10,
        direction: "OUT",
        payment_channel: "CASH",
        source_type: "OPERATING_EXPENSE",
        source_id: 1,
        amount_vnd: 150000,
        deleted_at: null,
      },
    ],
    audits: [],
    lockCalls: [],
  };

  const operatingExpenseRepository = {
    async withTransaction(fn) {
      return fn({ tx: true });
    },
    async findOperatingExpenseById(id) {
      return state.expenses.find((e) => e.id === Number(id)) ?? null;
    },
    async updateOperatingExpenseDetails({ id, ...fields }) {
      const item = state.expenses.find((e) => e.id === Number(id));
      if (!item) return null;
      Object.assign(item, {
        category: fields.category,
        expense_date: fields.expenseDate,
        amount_vnd: fields.amountVnd,
        funding_source: fields.fundingSource,
        payment_channel: fields.paymentChannel,
        note: fields.note,
      });
      return { ...item };
    },
    async softDeleteOperatingExpense(id) {
      const item = state.expenses.find((e) => e.id === Number(id));
      if (!item) return null;
      item.deleted_at = new Date();
      return { id: item.id };
    },
  };

  const cashbookRepository = {
    async getBranchBalancesForCheck(branchId, opts = {}) {
      state.lockCalls.push(Boolean(opts.lockBranch));
      if (lockedErrors) return { CASH: 10000, BANK_TRANSFER: 10000, total_vnd: 20000 };
      return { ...balances };
    },
    async insertCashbookEntry(entry) {
      const row = {
        id: 100 + state.cashbook.length,
        direction: entry.direction,
        payment_channel: entry.paymentChannel,
        source_type: entry.sourceType,
        source_id: entry.sourceId ?? null,
        amount_vnd: entry.amountVnd,
        note: entry.note ?? null,
        deleted_at: null,
      };
      state.cashbook.push(row);
      return row;
    },
  };

  const auditLogRepository = {
    async recordAuditLog(entry) {
      state.audits.push(entry);
      return { id: state.audits.length };
    },
  };

  return { state, operatingExpenseRepository, cashbookRepository, auditLogRepository };
}

describe("UC-29 Mức 2 — Unit test bù trừ sổ quỹ & validate (operating-expense-mutation)", () => {
  it("buildExpenseCashbookAdjustments phủ đủ 6 nhánh chênh lệch nguồn/kênh/số tiền", () => {
    const base = makeExpense({ amount_vnd: 150000, funding_source: "BRANCH_FUND", payment_channel: "CASH" });

    // Cùng BRANCH_FUND cùng kênh không đổi → rỗng
    expect(
      buildExpenseCashbookAdjustments(base, {
        fundingSource: "BRANCH_FUND",
        paymentChannel: "CASH",
        amountVnd: 150000,
      }),
    ).toEqual([]);

    // Cùng BRANCH_FUND cùng kênh tăng tiền 150.000 → 200.000: OUT 50.000
    expect(
      buildExpenseCashbookAdjustments(base, {
        fundingSource: "BRANCH_FUND",
        paymentChannel: "CASH",
        amountVnd: 200000,
      }),
    ).toMatchObject([{ direction: "OUT", paymentChannel: "CASH", amountVnd: 50000 }]);

    // Cùng BRANCH_FUND cùng kênh giảm tiền 150.000 → 100.000: IN 50.000
    expect(
      buildExpenseCashbookAdjustments(base, {
        fundingSource: "BRANCH_FUND",
        paymentChannel: "CASH",
        amountVnd: 100000,
      }),
    ).toMatchObject([{ direction: "IN", paymentChannel: "CASH", amountVnd: 50000 }]);

    // Cùng BRANCH_FUND đổi kênh CASH → BANK_TRANSFER: IN 150.000 CASH + OUT 150.000 BANK_TRANSFER
    expect(
      buildExpenseCashbookAdjustments(base, {
        fundingSource: "BRANCH_FUND",
        paymentChannel: "BANK_TRANSFER",
        amountVnd: 150000,
      }),
    ).toMatchObject([
      { direction: "IN", paymentChannel: "CASH", amountVnd: 150000 },
      { direction: "OUT", paymentChannel: "BANK_TRANSFER", amountVnd: 150000 },
    ]);

    // BRANCH_FUND → EXTERNAL: IN 150.000 CASH
    expect(
      buildExpenseCashbookAdjustments(base, {
        fundingSource: "EXTERNAL_OUT_OF_POCKET",
        paymentChannel: "CASH",
        amountVnd: 150000,
      }),
    ).toMatchObject([{ direction: "IN", paymentChannel: "CASH", amountVnd: 150000 }]);

    // EXTERNAL → BRANCH_FUND: OUT 150.000 kênh mới
    const extBase = makeExpense({
      amount_vnd: 150000,
      funding_source: "EXTERNAL_OUT_OF_POCKET",
      payment_channel: "CASH",
    });
    expect(
      buildExpenseCashbookAdjustments(extBase, {
        fundingSource: "BRANCH_FUND",
        paymentChannel: "CASH",
        amountVnd: 150000,
      }),
    ).toMatchObject([{ direction: "OUT", paymentChannel: "CASH", amountVnd: 150000 }]);

    // EXTERNAL → EXTERNAL: rỗng
    expect(
      buildExpenseCashbookAdjustments(extBase, {
        fundingSource: "EXTERNAL_OUT_OF_POCKET",
        paymentChannel: "BANK_TRANSFER",
        amountVnd: 150000,
      }),
    ).toEqual([]);
  });

  it("mergeAndValidateExpensePatch từ chối số tiền ≤ 0 (VAL-003) và ngày tương lai (VAL-004)", () => {
    const base = makeExpense();
    expect(() => mergeAndValidateExpensePatch(base, { amount_vnd: 0 }, TODAY)).toThrow(/VAL-003/);
    expect(() => mergeAndValidateExpensePatch(base, { expense_date: TOMORROW }, TODAY)).toThrow(
      /VAL-004/,
    );
    const ok = mergeAndValidateExpensePatch(base, { note: "Ghi chú mới" }, TODAY);
    expect(ok.note).toBe("Ghi chú mới");
    expect(ok.amountVnd).toBe(150000);
  });

  it("updateOperatingExpenseFlow phiếu APPROVED tăng tiền thiếu quỹ → BIZ-015 và không ghi sổ quỹ", async () => {
    const h = createHarness({ balances: { CASH: 20000, BANK_TRANSFER: 50000 } });
    await expect(
      updateOperatingExpenseFlow({
        authUser: { id: 1 },
        id: 1,
        payload: { amount_vnd: 200000 },
        deps: { ...h, now: () => new Date() },
      }),
    ).rejects.toThrow(/BIZ-015/);
    expect(h.state.cashbook).toHaveLength(1);
    expect(h.state.expenses[0].amount_vnd).toBe(150000);
    expect(h.state.lockCalls).toEqual([true]);
  });

  it("updateOperatingExpenseFlow phiếu REJECTED giữ nguyên trạng thái, không kiểm quỹ, không ghi sổ quỹ", async () => {
    const h = createHarness({ lockedErrors: true });
    h.state.expenses[0].status = "REJECTED";
    h.state.expenses[0].rejection_reason = "Thiếu hóa đơn";
    const res = await updateOperatingExpenseFlow({
      authUser: { id: 1 },
      id: 1,
      payload: { amount_vnd: 250000, note: "Đã bổ sung hóa đơn" },
      deps: { ...h, now: () => new Date() },
    });
    expect(res.status).toBe("REJECTED");
    expect(res.rejection_reason).toBe("Thiếu hóa đơn");
    expect(res.amount_vnd).toBe(250000);
    expect(h.state.cashbook).toHaveLength(1);
    expect(h.state.lockCalls).toEqual([]);
  });

  it("updateOperatingExpenseFlow phiếu APPROVED dùng BRANCH_FUND ghi OPERATING_EXPENSE_REVERSAL source_id = null và audit", async () => {
    const h = createHarness({
      balances: { CASH: 100000, BANK_TRANSFER: 500000 },
    });
    const res = await updateOperatingExpenseFlow({
      authUser: { id: 1 },
      id: 1,
      payload: { amount_vnd: 100000, payment_channel: "BANK_TRANSFER" },
      deps: { ...h, now: () => new Date() },
    });
    expect(res.reversal_cashbook_entry_ids).toHaveLength(2);
    const reversals = h.state.cashbook.filter((e) => e.source_type === "OPERATING_EXPENSE_REVERSAL");
    expect(reversals).toHaveLength(2);
    expect(reversals.every((r) => r.source_id === null && r.note.includes("#1"))).toBe(true);
    expect(h.state.audits[0].actionType).toBe(AUDIT_ACTIONS.OPERATING_EXPENSE_UPDATED);
  });

  it("deleteOperatingExpenseFlow phiếu APPROVED dùng BRANCH_FUND hoàn IN đúng kênh và ghi audit; phiếu PENDING không tạo sổ quỹ", async () => {
    const h = createHarness();
    const del = await deleteOperatingExpenseFlow({
      authUser: { id: 1 },
      id: 1,
      deps: h,
    });
    expect(del.deleted).toBe(true);
    expect(del.reversal_cashbook_entry_id).toBeTruthy();
    const prev = h.state.cashbook.at(-1);
    expect(prev).toMatchObject({
      direction: "IN",
      payment_channel: "CASH",
      source_type: "OPERATING_EXPENSE_REVERSAL",
      source_id: null,
      amount_vnd: 150000,
    });
    expect(h.state.audits[0].actionType).toBe(AUDIT_ACTIONS.OPERATING_EXPENSE_DELETED);

    const h2 = createHarness();
    h2.state.expenses[0].status = "PENDING_APPROVAL";
    const del2 = await deleteOperatingExpenseFlow({ authUser: { id: 1 }, id: 1, deps: h2 });
    expect(del2.reversal_cashbook_entry_id).toBeNull();
    expect(h2.state.cashbook).toHaveLength(1);
  });

  it("service chặn 4 vai trò không phải ADMIN gọi update/delete → 403 AUTH-002 + AUTH_DENIED", async () => {
    const h = createHarness();
    const service = createOperatingExpenseService({
      operatingExpenseRepository: h.operatingExpenseRepository,
      cashbookRepository: h.cashbookRepository,
      auditLogRepository: h.auditLogRepository,
    });
    for (const role of [ROLES.ACCOUNTANT, ROLES.BRANCH_OPS, ROLES.SALE_CSKH, ROLES.SHIPPER]) {
      const user = {
        id: 9,
        assignments: [{ role_code: role, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 }],
      };
      await expect(
        service.updateOperatingExpense({ authUser: user, id: 1, payload: { amount_vnd: 50000 } }),
      ).rejects.toThrow(/AUTH-002/);
      await expect(
        service.deleteOperatingExpense({ authUser: user, id: 1 }),
      ).rejects.toThrow(/AUTH-002/);
    }
    expect(h.state.audits.filter((a) => a.actionType === AUDIT_ACTIONS.AUTH_DENIED)).toHaveLength(8);
  });
});
