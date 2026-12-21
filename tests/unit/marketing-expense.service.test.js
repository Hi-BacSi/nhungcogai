/**
 * Unit test UC-30 — marketing-expense.service.js (Chi phí marketing theo chi nhánh).
 *
 * Đáp án tính tay chốt trước khi viết test:
 *  - TC-120: Kế toán nhập khoản `In tem nhãn` (LABELS) 300.000 đ cho Sài Gòn
 *    → chi phí marketing Sài Gòn tăng đúng 300.000 đ, Bảo Lộc giữ 0 đ.
 *  - TC-122: Kế toán nhập khoản chi dùng chung 300.000 đ, phân bổ SG 200.000 đ, BL 0 đ
 *    → chặn lưu (422 BIZ-016), `difference_vnd = 100.000 đ`.
 */

import { describe, expect, it } from "vitest";

import { AUDIT_ACTIONS, ROLES, SCOPE_TYPES } from "../../src/api/config/roles.js";
import {
  createMarketingExpenseService,
  normalizeMarketingExpenseDateRange,
} from "../../src/api/services/marketing-expense.service.js";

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

const ADMIN = makeAuthUser(ROLES.ADMIN, { id: 1 });
const ACCOUNTANT = makeAuthUser(ROLES.ACCOUNTANT, { id: 5 });
const SALE_SG = makeAuthUser(ROLES.SALE_CSKH, { id: 2, branchId: 1 });
const BRANCH_OPS_SG = makeAuthUser(ROLES.BRANCH_OPS, { id: 3, branchId: 1 });
const SHIPPER_SG = makeAuthUser(ROLES.SHIPPER, { id: 4, branchId: 1 });

function createInMemoryHarness({ now = new Date("2026-12-21T06:00:00Z") } = {}) {
  const state = {
    nextId: 1,
    branches: [
      { id: 1, code: "SG", name: "Sài Gòn", status: "ACTIVE", deleted_at: null },
      { id: 2, code: "BL", name: "Bảo Lộc", status: "ACTIVE", deleted_at: null },
    ],
    expenses: [],
    allocations: [],
    cashbook: [],
    audits: [],
  };

  let txQueue = Promise.resolve();

  function snapshot() {
    return {
      expenses: state.expenses.map((e) => ({ ...e })),
      allocations: state.allocations.map((a) => ({ ...a })),
      cashbook: state.cashbook.map((c) => ({ ...c })),
      audits: [...state.audits],
    };
  }

  function restore(snap) {
    state.expenses = snap.expenses;
    state.allocations = snap.allocations;
    state.cashbook = snap.cashbook;
    state.audits = snap.audits;
  }

  const marketingExpenseRepository = {
    async withTransaction(fn) {
      const run = txQueue.then(async () => {
        const snap = snapshot();
        try {
          return await fn({ tx: true });
        } catch (err) {
          restore(snap);
          throw err;
        }
      });
      txQueue = run.catch(() => {});
      return run;
    },
    async findBranchesByIds(ids) {
      const wanted = new Set(ids.map(Number));
      return state.branches.filter((b) => !b.deleted_at && wanted.has(b.id));
    },
    async insertMarketingExpense(row) {
      const created = {
        id: state.nextId++,
        created_by_user_id: row.createdByUserId,
        created_by_name: `User${row.createdByUserId}`,
        category: row.category,
        expense_date: row.expenseDate,
        total_amount_vnd: row.totalAmountVnd,
        funding_source: row.fundingSource,
        payment_channel: row.paymentChannel,
        note: row.note ?? null,
        created_at: now.toISOString(),
        updated_at: now.toISOString(),
        deleted_at: null,
      };
      state.expenses.push(created);
      return { ...created };
    },
    async insertAllocations({ marketingExpenseId, allocations }) {
      const inserted = allocations.map((alloc) => {
        const row = {
          id: state.nextId++,
          marketing_expense_id: marketingExpenseId,
          branch_id: alloc.branch_id,
          allocated_amount_vnd: alloc.allocated_amount_vnd,
          created_at: now.toISOString(),
          deleted_at: null,
        };
        state.allocations.push(row);
        return { ...row };
      });
      return inserted;
    },
    async listMarketingExpenses({ branchId, category, fromYmd, toYmd, page = 1, limit = 20 }) {
      const filtered = state.expenses.filter((e) => {
        if (e.deleted_at) return false;
        if (e.expense_date < fromYmd || e.expense_date > toYmd) return false;
        if (category && e.category !== category) return false;
        if (branchId != null) {
          const hasBranch = state.allocations.some(
            (a) => a.marketing_expense_id === e.id && a.branch_id === Number(branchId),
          );
          if (!hasBranch) return false;
        }
        return true;
      });
      const data = filtered.slice((page - 1) * limit, page * limit).map((e) => {
        const allocs = state.allocations
          .filter((a) => a.marketing_expense_id === e.id)
          .map((a) => {
            const b = state.branches.find((item) => item.id === a.branch_id);
            return {
              ...a,
              branch_code: b?.code ?? null,
              branch_name: b?.name ?? null,
            };
          });
        return { ...e, allocations: allocs };
      });
      const byBranchMap = new Map();
      for (const e of filtered) {
        for (const a of state.allocations.filter((x) => x.marketing_expense_id === e.id)) {
          const b = state.branches.find((item) => item.id === a.branch_id);
          const code = b?.code ?? String(a.branch_id);
          byBranchMap.set(a.branch_id, {
            branch_id: a.branch_id,
            branch_code: code,
            allocated_vnd:
              (byBranchMap.get(a.branch_id)?.allocated_vnd ?? 0) + a.allocated_amount_vnd,
          });
        }
      }
      return {
        data,
        total: filtered.length,
        summary: {
          total_amount_vnd: filtered.reduce((acc, e) => acc + e.total_amount_vnd, 0),
          by_branch: [...byBranchMap.values()],
        },
      };
    },
  };

  const cashbookRepository = {
    async getBranchBalancesForCheck(branchId) {
      const rows = state.cashbook.filter(
        (c) => c.branch_id === Number(branchId) && !c.deleted_at,
      );
      const CASH = rows
        .filter((c) => c.payment_channel === "CASH")
        .reduce((acc, c) => acc + (c.direction === "IN" ? c.amount_vnd : -c.amount_vnd), 0);
      const BANK_TRANSFER = rows
        .filter((c) => c.payment_channel === "BANK_TRANSFER")
        .reduce((acc, c) => acc + (c.direction === "IN" ? c.amount_vnd : -c.amount_vnd), 0);
      return { CASH, BANK_TRANSFER, total_vnd: CASH + BANK_TRANSFER };
    },
    async insertCashbookEntry(entry) {
      const row = {
        id: state.nextId++,
        branch_id: entry.branchId,
        created_by_user_id: entry.createdByUserId,
        direction: entry.direction,
        payment_channel: entry.paymentChannel,
        source_type: entry.sourceType,
        source_id: entry.sourceId,
        amount_vnd: entry.amountVnd,
        note: entry.note ?? null,
        deleted_at: null,
      };
      state.cashbook.push(row);
      return { ...row };
    },
  };

  const auditLogRepository = {
    async recordAuditLog(entry) {
      state.audits.push({ id: state.nextId++, ...entry });
      return { id: state.nextId - 1 };
    },
  };

  function seedOpening(branchId, channel, amountVnd) {
    state.cashbook.push({
      id: state.nextId++,
      branch_id: branchId,
      created_by_user_id: 1,
      direction: "IN",
      payment_channel: channel,
      source_type: "OPENING_BALANCE",
      source_id: null,
      amount_vnd: amountVnd,
      deleted_at: null,
    });
  }

  const service = createMarketingExpenseService({
    marketingExpenseRepository,
    cashbookRepository,
    auditLogRepository,
    now: () => now,
  });

  return { service, state, seedOpening, cashbookRepository, marketingExpenseRepository };
}

describe("Checklist UC-30 — Nghiệp vụ Chi phí marketing theo chi nhánh (Unit)", () => {
  it("normalizeMarketingExpenseDateRange: mặc định đầu tháng → hôm nay (UTC+7), chặn đảo ngược/quá 366 ngày → VAL-005", () => {
    const now = new Date("2026-12-21T06:00:00Z");
    expect(normalizeMarketingExpenseDateRange(null, null, now)).toEqual({
      from: "2026-12-01",
      to: "2026-12-21",
    });
    expect(() => normalizeMarketingExpenseDateRange("2026-12-20", "2026-12-01", now)).toThrowError(
      /VAL-005/,
    );
    expect(() => normalizeMarketingExpenseDateRange("2020-01-01", "2026-12-21", now)).toThrowError(
      /VAL-005/,
    );
  });

  it("TC-120: Kế toán nhập In tem nhãn 300.000 đ cho Sài Gòn → marketing SG tăng đúng 300.000 đ, BL giữ 0 đ", async () => {
    const { service, state, seedOpening } = createInMemoryHarness();
    seedOpening(1, "CASH", 500000);

    const created = await service.createMarketingExpense({
      authUser: ACCOUNTANT,
      payload: {
        category: "LABELS",
        expense_date: "2026-12-21",
        total_amount_vnd: 300000,
        funding_source: "BRANCH_FUND",
        payment_channel: "CASH",
        note: "In tem nhãn lô Tết",
        allocations: [{ branch_id: 1, allocated_amount_vnd: 300000 }],
      },
    });

    expect(created.id).toBeDefined();
    expect(created.total_amount_vnd).toBe(300000);
    expect(created.allocations).toHaveLength(1);
    expect(created.allocations[0].branch_id).toBe(1);
    expect(created.allocations[0].allocated_amount_vnd).toBe(300000);

    // Sổ quỹ Sài Gòn bị trừ đúng 300.000 đ (500.000 → 200.000), Bảo Lộc không đổi
    const sgBalance = await state.cashbook
      .filter((c) => c.branch_id === 1)
      .reduce((acc, c) => acc + (c.direction === "IN" ? c.amount_vnd : -c.amount_vnd), 0);
    const blEntries = state.cashbook.filter((c) => c.branch_id === 2);
    expect(sgBalance).toBe(200000);
    expect(blEntries).toHaveLength(0);

    // Bút toán sổ quỹ dùng source_id = allocation.id
    const outEntry = state.cashbook.find((c) => c.source_type === "MARKETING_EXPENSE");
    expect(outEntry).toBeDefined();
    expect(outEntry.direction).toBe("OUT");
    expect(outEntry.source_id).toBe(created.allocations[0].id);

    // Ghi audit_logs.MARKETING_EXPENSE_RECORDED
    expect(state.audits).toHaveLength(1);
    expect(state.audits[0].actionType).toBe(AUDIT_ACTIONS.MARKETING_EXPENSE_RECORDED);
    expect(state.audits[0].entityType).toBe("marketing_expenses");
    expect(state.audits[0].entityId).toBe(created.id);

    // Tổng hợp theo chi nhánh: SG 300.000 đ, BL 0 đ
    const list = await service.listMarketingExpenses({ authUser: ACCOUNTANT, query: {} });
    const sgSummary = list.summary.by_branch.find((b) => b.branch_code === "SG");
    const blSummary = list.summary.by_branch.find((b) => b.branch_code === "BL");
    expect(sgSummary?.allocated_vnd).toBe(300000);
    expect(blSummary).toBeUndefined();
    expect(list.summary.total_amount_vnd).toBe(300000);
  });

  it("Phân bổ dùng chung 2 chi nhánh: tạo 2 bút toán sổ quỹ với source_id = từng allocation.id (không đụng uq_cashbook_entries_source)", async () => {
    const { service, state, seedOpening } = createInMemoryHarness();
    seedOpening(1, "BANK_TRANSFER", 500000);
    seedOpening(2, "BANK_TRANSFER", 500000);

    const created = await service.createMarketingExpense({
      authUser: ADMIN,
      payload: {
        category: "PHOTOGRAPHY",
        expense_date: "2026-12-20",
        total_amount_vnd: 300000,
        funding_source: "BRANCH_FUND",
        payment_channel: "BANK_TRANSFER",
        note: "Chụp ảnh dùng chung 2 chi nhánh",
        allocations: [
          { branch_id: 1, allocated_amount_vnd: 200000 },
          { branch_id: 2, allocated_amount_vnd: 100000 },
        ],
      },
    });

    expect(created.allocations).toHaveLength(2);
    const outEntries = state.cashbook.filter((c) => c.source_type === "MARKETING_EXPENSE");
    expect(outEntries).toHaveLength(2);
    const allocIds = created.allocations.map((a) => a.id).sort((a, b) => a - b);
    const sourceIds = outEntries.map((e) => e.source_id).sort((a, b) => a - b);
    expect(sourceIds).toEqual(allocIds);
    expect(new Set(sourceIds).size).toBe(2);
  });

  it("Nguồn tiền EXTERNAL_OUT_OF_POCKET: không trừ quỹ và không tạo bút toán sổ quỹ", async () => {
    const { service, state } = createInMemoryHarness();
    const created = await service.createMarketingExpense({
      authUser: ADMIN,
      payload: {
        category: "ADS",
        expense_date: "2026-12-21",
        total_amount_vnd: 150000,
        funding_source: "EXTERNAL_OUT_OF_POCKET",
        payment_channel: "CASH",
        allocations: [{ branch_id: 1, allocated_amount_vnd: 150000 }],
      },
    });

    expect(created.cashbook_entry_ids).toEqual([]);
    expect(state.cashbook).toHaveLength(0);
    expect(state.audits[0].actionType).toBe(AUDIT_ACTIONS.MARKETING_EXPENSE_RECORDED);
  });

  it("TC-122 (E3): nhập 300.000 đ nhưng chỉ phân bổ SG 200.000 đ → chặn 422 BIZ-016 kèm difference_vnd = 100.000 đ", async () => {
    const { service, state } = createInMemoryHarness();

    await expect(
      service.createMarketingExpense({
        authUser: ACCOUNTANT,
        payload: {
          category: "PACKAGING",
          expense_date: "2026-12-21",
          total_amount_vnd: 300000,
          funding_source: "BRANCH_FUND",
          payment_channel: "CASH",
          allocations: [{ branch_id: 1, allocated_amount_vnd: 200000 }],
        },
      }),
    ).rejects.toMatchObject({
      code: "BIZ-016",
      details: [
        {
          field: "allocations",
          issue: "ALLOCATION_SUM_MISMATCH",
          expected_vnd: 300000,
          allocated_vnd: 200000,
          difference_vnd: 100000,
        },
      ],
    });
    expect(state.expenses).toHaveLength(0);
    expect(state.allocations).toHaveLength(0);
  });

  it("E3: mảng allocations rỗng → 422 BIZ-016 (MISSING_ALLOCATIONS)", async () => {
    const { service } = createInMemoryHarness();
    await expect(
      service.createMarketingExpense({
        authUser: ACCOUNTANT,
        payload: {
          category: "ADS",
          expense_date: "2026-12-21",
          total_amount_vnd: 300000,
          funding_source: "BRANCH_FUND",
          payment_channel: "CASH",
          allocations: [],
        },
      }),
    ).rejects.toMatchObject({
      code: "BIZ-016",
      details: [
        {
          field: "allocations",
          issue: "MISSING_ALLOCATIONS",
          expected_vnd: 300000,
          allocated_vnd: 0,
          difference_vnd: 300000,
        },
      ],
    });
  });

  it("E1/E2/VAL-004: chặn hạng mục sai (VAL-001), số tiền <= 0 (VAL-003), ngày tương lai (VAL-004)", async () => {
    const { service } = createInMemoryHarness({ now: new Date("2026-12-21T06:00:00Z") });

    await expect(
      service.createMarketingExpense({
        authUser: ACCOUNTANT,
        payload: {
          category: "UNKNOWN",
          expense_date: "2026-12-21",
          total_amount_vnd: 100000,
          funding_source: "BRANCH_FUND",
          allocations: [{ branch_id: 1, allocated_amount_vnd: 100000 }],
        },
      }),
    ).rejects.toMatchObject({ code: "VAL-001" });

    await expect(
      service.createMarketingExpense({
        authUser: ACCOUNTANT,
        payload: {
          category: "ADS",
          expense_date: "2026-12-21",
          total_amount_vnd: 0,
          funding_source: "BRANCH_FUND",
          allocations: [{ branch_id: 1, allocated_amount_vnd: 0 }],
        },
      }),
    ).rejects.toMatchObject({ code: "VAL-003" });

    await expect(
      service.createMarketingExpense({
        authUser: ACCOUNTANT,
        payload: {
          category: "ADS",
          expense_date: "2026-12-22",
          total_amount_vnd: 100000,
          funding_source: "BRANCH_FUND",
          allocations: [{ branch_id: 1, allocated_amount_vnd: 100000 }],
        },
      }),
    ).rejects.toMatchObject({ code: "VAL-004" });
  });

  it("BRANCH_FUND thiếu số dư quỹ đúng kênh → 409 BIZ-015 và rollback toàn bộ", async () => {
    const { service, state, seedOpening } = createInMemoryHarness();
    seedOpening(1, "CASH", 100000);

    await expect(
      service.createMarketingExpense({
        authUser: ACCOUNTANT,
        payload: {
          category: "ADS",
          expense_date: "2026-12-21",
          total_amount_vnd: 300000,
          funding_source: "BRANCH_FUND",
          payment_channel: "CASH",
          allocations: [{ branch_id: 1, allocated_amount_vnd: 300000 }],
        },
      }),
    ).rejects.toMatchObject({ code: "BIZ-015" });

    expect(state.expenses).toHaveLength(0);
    expect(state.allocations).toHaveLength(0);
    expect(state.cashbook.filter((c) => c.source_type === "MARKETING_EXPENSE")).toHaveLength(0);
  });

  it("Chi nhánh phân bổ không tồn tại → 404 APP-002", async () => {
    const { service, state } = createInMemoryHarness();
    await expect(
      service.createMarketingExpense({
        authUser: ADMIN,
        payload: {
          category: "ADS",
          expense_date: "2026-12-21",
          total_amount_vnd: 100000,
          funding_source: "EXTERNAL_OUT_OF_POCKET",
          allocations: [{ branch_id: 999, allocated_amount_vnd: 100000 }],
        },
      }),
    ).rejects.toMatchObject({ code: "APP-002" });
    expect(state.expenses).toHaveLength(0);
  });

  it("E4: Sale & CSKH, Vận hành chi nhánh, Giao hàng bị chặn AUTH-002 + ghi AUTH_DENIED (kể cả payload lỗi)", async () => {
    const { service, state } = createInMemoryHarness();

    for (const user of [SALE_SG, BRANCH_OPS_SG, SHIPPER_SG]) {
      await expect(
        service.listMarketingExpenses({ authUser: user, query: {} }),
      ).rejects.toMatchObject({ code: "AUTH-002" });

      // Payload hoàn toàn lỗi vẫn phải trả 403 AUTH-002 trước validate
      await expect(
        service.createMarketingExpense({
          authUser: user,
          payload: { category: "", total_amount_vnd: -1, allocations: [] },
        }),
      ).rejects.toMatchObject({ code: "AUTH-002" });
    }

    const denied = state.audits.filter((a) => a.actionType === AUDIT_ACTIONS.AUTH_DENIED);
    expect(denied).toHaveLength(6);
    expect(denied.every((a) => a.entityType === "marketing_expenses")).toBe(true);
  });

  it("TD-023: createMarketingExpense ánh xạ 23505 từ cashbook sang 409 BIZ-015 và guard created?.id", async () => {
    const { service, seedOpening, cashbookRepository, marketingExpenseRepository } =
      createInMemoryHarness();
    seedOpening(1, "CASH", 500000);

    cashbookRepository.insertCashbookEntry = async () => {
      const err = new Error("duplicate key");
      err.code = "23505";
      throw err;
    };

    await expect(
      service.createMarketingExpense({
        authUser: ACCOUNTANT,
        payload: {
          category: "LABELS",
          expense_date: "2026-12-21",
          total_amount_vnd: 100000,
          funding_source: "BRANCH_FUND",
          payment_channel: "CASH",
          allocations: [{ branch_id: 1, allocated_amount_vnd: 100000 }],
        },
      }),
    ).rejects.toMatchObject({ code: "BIZ-015" });

    marketingExpenseRepository.insertMarketingExpense = async () => null;
    await expect(
      service.createMarketingExpense({
        authUser: ACCOUNTANT,
        payload: {
          category: "LABELS",
          expense_date: "2026-12-21",
          total_amount_vnd: 100000,
          funding_source: "EXTERNAL_OUT_OF_POCKET",
          allocations: [{ branch_id: 1, allocated_amount_vnd: 100000 }],
        },
      }),
    ).rejects.toMatchObject({ code: "APP-000" });
  });
});
