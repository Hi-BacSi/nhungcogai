/**
 * Unit test UC-29 — operating-expense.service.js (Chi phí vận hành chi nhánh).
 *
 * Đáp án tính tay chốt trước khi viết test:
 *  - TC-115: quỹ Sài Gòn đầu kỳ 500.000 đ (CASH) − chi Tiền xăng tự đi ship 150.000 đ
 *    (BRANCH_FUND, CASH) sau khi Kế toán duyệt = 350.000 đ; tổng chi phí vận hành đã duyệt
 *    Sài Gòn tăng đúng 150.000 đ (từ 0 đ → 150.000 đ).
 */

import { describe, it, expect } from "vitest";

import { AUDIT_ACTIONS, ROLES, SCOPE_TYPES } from "../../src/api/config/roles.js";
import {
  createOperatingExpenseService,
  normalizeOperatingExpenseDateRange,
} from "../../src/api/services/operating-expense.service.js";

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

function createInMemoryHarness({ now = new Date("2026-12-21T06:00:00Z") } = {}) {
  const state = {
    nextId: 1,
    branches: [
      { id: 1, code: "SG", name: "Sài Gòn", status: "ACTIVE", deleted_at: null },
      { id: 2, code: "BL", name: "Bảo Lộc", status: "ACTIVE", deleted_at: null },
    ],
    expenses: [],
    cashbook: [],
    audits: [],
    failCashbookInsert: false,
  };

  let txQueue = Promise.resolve();

  function snapshot() {
    return {
      expenses: state.expenses.map((e) => ({ ...e })),
      cashbook: state.cashbook.map((c) => ({ ...c })),
      audits: [...state.audits],
    };
  }

  function restore(snap) {
    state.expenses = snap.expenses;
    state.cashbook = snap.cashbook;
    state.audits = snap.audits;
  }

  const operatingExpenseRepository = {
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
    async findBranchById(branchId) {
      return state.branches.find((b) => b.id === Number(branchId) && !b.deleted_at) ?? null;
    },
    async listOperatingExpenses({
      branchIds,
      isGlobal,
      branchId,
      status,
      category,
      from,
      to,
      page = 1,
      limit = 20,
      currentMonthStart,
      currentMonthEnd,
    }) {
      const inScope = (bid) => {
        if (branchId != null) return bid === Number(branchId);
        if (!isGlobal) {
          const allowed = (branchIds ?? []).map(Number);
          return allowed.includes(bid);
        }
        return true;
      };
      const filtered = state.expenses.filter(
        (e) =>
          !e.deleted_at &&
          inScope(e.branch_id) &&
          e.expense_date >= from &&
          e.expense_date <= to &&
          (!status || e.status === status) &&
          (!category || e.category === category),
      );
      const start = (page - 1) * limit;
      const pending_amount_vnd = filtered
        .filter((e) => e.status === "PENDING_APPROVAL")
        .reduce((acc, e) => acc + e.amount_vnd, 0);
      const approved_amount_vnd = filtered
        .filter((e) => e.status === "APPROVED")
        .reduce((acc, e) => acc + e.amount_vnd, 0);

      // Cờ E7 độc lập hoàn toàn với bộ lọc status/category/from/to
      const scopedBranches = state.branches.filter(
        (b) => !b.deleted_at && b.status === "ACTIVE" && inScope(b.id),
      );
      let missing = false;
      for (const b of scopedBranches) {
        const monthRows = state.expenses.filter(
          (e) =>
            !e.deleted_at &&
            e.branch_id === b.id &&
            (e.status === "PENDING_APPROVAL" || e.status === "APPROVED") &&
            e.expense_date >= currentMonthStart &&
            e.expense_date <= currentMonthEnd,
        );
        const hasElectricity = monthRows.some((e) => e.category === "FRIDGE_ELECTRICITY");
        const hasFuel = monthRows.some((e) => e.category === "DELIVERY_FUEL");
        if (!hasElectricity || !hasFuel) {
          missing = true;
          break;
        }
      }

      const enriched = filtered.slice(start, start + limit).map((e) => {
        const b = state.branches.find((item) => item.id === e.branch_id);
        return {
          ...e,
          branch_code: b?.code ?? null,
          branch_name: b?.name ?? null,
          created_by_name: `User${e.created_by_user_id}`,
          reviewed_by_name: e.reviewed_by_user_id ? `User${e.reviewed_by_user_id}` : null,
        };
      });
      return {
        data: enriched,
        total: filtered.length,
        summary: {
          pending_amount_vnd,
          approved_amount_vnd,
          missing_electricity_or_fuel_in_month: missing,
        },
      };
    },
    async insertOperatingExpense(row) {
      const branch = state.branches.find((b) => b.id === Number(row.branchId));
      const created = {
        id: state.nextId++,
        branch_id: row.branchId,
        branch_code: branch?.code ?? null,
        branch_name: branch?.name ?? null,
        created_by_user_id: row.createdByUserId,
        created_by_name: `User${row.createdByUserId}`,
        reviewed_by_user_id: null,
        reviewed_by_name: null,
        category: row.category,
        expense_date: row.expenseDate,
        amount_vnd: row.amountVnd,
        funding_source: row.fundingSource,
        payment_channel: row.paymentChannel,
        status: "PENDING_APPROVAL",
        note: row.note ?? null,
        rejection_reason: null,
        reviewed_at: null,
        created_at: now.toISOString(),
        updated_at: now.toISOString(),
        deleted_at: null,
      };
      state.expenses.push(created);
      return { ...created };
    },
    async findOperatingExpenseById(id, _client, { forUpdate = false } = {}) {
      void forUpdate;
      const found = state.expenses.find((e) => e.id === Number(id) && !e.deleted_at);
      if (!found) return null;
      const branch = state.branches.find((b) => b.id === found.branch_id);
      return {
        ...found,
        branch_code: branch?.code ?? null,
        branch_name: branch?.name ?? null,
        created_by_name: `User${found.created_by_user_id}`,
        reviewed_by_name: found.reviewed_by_user_id ? `User${found.reviewed_by_user_id}` : null,
      };
    },
    async updateOperatingExpenseReview({ id, status, reviewedByUserId, rejectionReason = null }) {
      const found = state.expenses.find((e) => e.id === Number(id));
      if (!found) return null;
      found.status = status;
      found.reviewed_by_user_id = reviewedByUserId;
      found.rejection_reason = rejectionReason;
      found.reviewed_at = now.toISOString();
      found.updated_at = now.toISOString();
      return { ...found };
    },
  };

  const cashbookRepository = {
    async getBranchBalancesForCheck(branchId) {
      const rows = state.cashbook.filter(
        (c) => c.branch_id === Number(branchId) && !c.deleted_at,
      );
      const CASH = rows
        .filter((r) => r.payment_channel === "CASH")
        .reduce((acc, r) => acc + (r.direction === "IN" ? r.amount_vnd : -r.amount_vnd), 0);
      const BANK_TRANSFER = rows
        .filter((r) => r.payment_channel === "BANK_TRANSFER")
        .reduce((acc, r) => acc + (r.direction === "IN" ? r.amount_vnd : -r.amount_vnd), 0);
      return { CASH, BANK_TRANSFER, total_vnd: CASH + BANK_TRANSFER };
    },
    async insertCashbookEntry(row) {
      if (state.failCashbookInsert) throw new Error("DB insert cashbook failed");
      const entry = {
        id: state.nextId++,
        branch_id: Number(row.branchId),
        created_by_user_id: Number(row.createdByUserId),
        direction: row.direction,
        payment_channel: row.paymentChannel,
        source_type: row.sourceType,
        source_id: row.sourceId ?? null,
        amount_vnd: row.amountVnd,
        occurred_at: row.occurredAt ?? now.toISOString(),
        note: row.note ?? null,
        deleted_at: null,
        created_at: now.toISOString(),
      };
      state.cashbook.push(entry);
      return { ...entry };
    },
  };

  const auditLogRepository = {
    async recordAuditLog(entry) {
      state.audits.push({ id: state.nextId++, ...entry });
      return { id: state.nextId - 1 };
    },
  };

  const service = createOperatingExpenseService({
    operatingExpenseRepository,
    cashbookRepository,
    auditLogRepository,
    now: () => now,
  });

  function seedOpeningBalance(branchId, channel, amountVnd) {
    state.cashbook.push({
      id: state.nextId++,
      branch_id: branchId,
      created_by_user_id: 1,
      direction: "IN",
      payment_channel: channel,
      source_type: "OPENING_BALANCE",
      source_id: null,
      amount_vnd: amountVnd,
      occurred_at: "2026-11-30T23:59:59+07:00",
      note: "Số dư đầu kỳ",
      deleted_at: null,
      created_at: "2026-11-30T23:59:59+07:00",
    });
  }

  return { service, state, seedOpeningBalance, cashbookRepository, operatingExpenseRepository };
}

describe("UC-29 operating-expense.service — unit", () => {
  it("normalizeOperatingExpenseDateRange: mặc định đầu tháng → hôm nay, chặn from > to hoặc > 366 ngày (VAL-005)", () => {
    const fixedNow = new Date("2026-12-21T06:00:00Z");
    expect(normalizeOperatingExpenseDateRange(null, null, fixedNow)).toEqual({
      from: "2026-12-01",
      to: "2026-12-21",
    });
    expect(() =>
      normalizeOperatingExpenseDateRange("2026-12-21", "2026-12-01", fixedNow),
    ).toThrowError(expect.objectContaining({ code: "VAL-005" }));
    expect(() =>
      normalizeOperatingExpenseDateRange("2025-01-01", "2026-12-21", fixedNow),
    ).toThrowError(expect.objectContaining({ code: "VAL-005" }));
  });

  it("TC-115: BRANCH_OPS SG lập phiếu Tiền xăng tự đi ship 150.000 đ (BRANCH_FUND, CASH) → Kế toán duyệt: quỹ SG giảm đúng 150.000 đ", async () => {
    const { service, state, seedOpeningBalance } = createInMemoryHarness();
    seedOpeningBalance(1, "CASH", 500000);
    const bepSg = makeAuthUser(ROLES.BRANCH_OPS, { id: 3, branchId: 1 });
    const keToan = makeAuthUser(ROLES.ACCOUNTANT, { id: 5 });

    const created = await service.createOperatingExpense({
      authUser: bepSg,
      payload: {
        category: "DELIVERY_FUEL",
        expense_date: "2026-12-21",
        amount_vnd: 150000,
        funding_source: "BRANCH_FUND",
        payment_channel: "CASH",
        note: "Đổ xăng đi giao đơn",
      },
    });
    expect(created.status).toBe("PENDING_APPROVAL");
    expect(state.cashbook.reduce((a, c) => a + (c.direction === "IN" ? c.amount_vnd : -c.amount_vnd), 0)).toBe(500000);

    const approved = await service.approveOperatingExpense({ authUser: keToan, id: created.id });
    expect(approved.status).toBe("APPROVED");
    expect(approved.cashbook_entry_id).toBeTruthy();

    const balanceSg = await (async () => {
      const rows = state.cashbook.filter((c) => c.branch_id === 1 && c.payment_channel === "CASH");
      return rows.reduce((a, r) => a + (r.direction === "IN" ? r.amount_vnd : -r.amount_vnd), 0);
    })();
    expect(balanceSg).toBe(350000); // 500.000 − 150.000

    const listRes = await service.listOperatingExpenses({
      authUser: keToan,
      query: { branchId: 1 },
    });
    expect(listRes.summary.approved_amount_vnd).toBe(150000);
    expect(state.audits.map((a) => a.actionType)).toEqual([
      AUDIT_ACTIONS.OPERATING_EXPENSE_CREATED,
      AUDIT_ACTIONS.OPERATING_EXPENSE_APPROVED,
    ]);
  });

  it("E1: thiếu/ sai danh mục → 400 VAL-001; số tiền ≤ 0 → 422 VAL-003; E2: ngày chi tương lai → 422 VAL-004", async () => {
    const { service } = createInMemoryHarness();
    const bepSg = makeAuthUser(ROLES.BRANCH_OPS, { id: 3, branchId: 1 });

    await expect(
      service.createOperatingExpense({
        authUser: bepSg,
        payload: {
          category: "INVALID",
          expense_date: "2026-12-21",
          amount_vnd: 150000,
          funding_source: "BRANCH_FUND",
        },
      }),
    ).rejects.toMatchObject({ code: "VAL-001" });

    for (const badAmount of [0, -50000]) {
      await expect(
        service.createOperatingExpense({
          authUser: bepSg,
          payload: {
            category: "DELIVERY_FUEL",
            expense_date: "2026-12-21",
            amount_vnd: badAmount,
            funding_source: "EXTERNAL_OUT_OF_POCKET",
          },
        }),
      ).rejects.toMatchObject({ code: "VAL-003" });
    }

    await expect(
      service.createOperatingExpense({
        authUser: bepSg,
        payload: {
          category: "DELIVERY_FUEL",
          expense_date: "2026-12-22",
          amount_vnd: 150000,
          funding_source: "EXTERNAL_OUT_OF_POCKET",
        },
      }),
    ).rejects.toMatchObject({ code: "VAL-004" });
  });

  it("E3: kiểm số dư quỹ theo đúng kênh payment_channel cả lúc tạo và lúc duyệt (BIZ-015)", async () => {
    const { service, state, seedOpeningBalance } = createInMemoryHarness();
    // Có 500.000 đ BANK_TRANSFER nhưng 0 đ CASH
    seedOpeningBalance(1, "BANK_TRANSFER", 500000);
    const bepSg = makeAuthUser(ROLES.BRANCH_OPS, { id: 3, branchId: 1 });
    const keToan = makeAuthUser(ROLES.ACCOUNTANT, { id: 5 });

    // Tạo phiếu CASH 100.000 đ từ quỹ → thiếu CASH dù tổng quỹ đủ 500.000 đ
    await expect(
      service.createOperatingExpense({
        authUser: bepSg,
        payload: {
          category: "DELIVERY_FUEL",
          expense_date: "2026-12-21",
          amount_vnd: 100000,
          funding_source: "BRANCH_FUND",
          payment_channel: "CASH",
        },
      }),
    ).rejects.toMatchObject({ code: "BIZ-015" });

    // Tạo phiếu BANK_TRANSFER 400.000 đ (đủ quỹ lúc tạo) rồi rút quỹ trước khi duyệt
    const created = await service.createOperatingExpense({
      authUser: bepSg,
      payload: {
        category: "DELIVERY_FUEL",
        expense_date: "2026-12-21",
        amount_vnd: 400000,
        funding_source: "BRANCH_FUND",
        payment_channel: "BANK_TRANSFER",
      },
    });
    state.cashbook.push({
      id: 999,
      branch_id: 1,
      created_by_user_id: 1,
      direction: "OUT",
      payment_channel: "BANK_TRANSFER",
      source_type: "BATCH_INGREDIENT",
      source_id: 10,
      amount_vnd: 200000,
      occurred_at: "2026-12-21T07:00:00+07:00",
      deleted_at: null,
      created_at: "2026-12-21T07:00:00+07:00",
    });

    // Lúc duyệt chỉ còn 300.000 đ BANK_TRANSFER < 400.000 đ → 409 BIZ-015, phiếu vẫn PENDING_APPROVAL
    await expect(
      service.approveOperatingExpense({ authUser: keToan, id: created.id }),
    ).rejects.toMatchObject({ code: "BIZ-015" });
    expect(state.expenses[0].status).toBe("PENDING_APPROVAL");
  });

  it("E4: từ chối phiếu mà bỏ trống lý do → 422 BIZ-010; có lý do → REJECTED + audit", async () => {
    const { service, state } = createInMemoryHarness();
    const bepSg = makeAuthUser(ROLES.BRANCH_OPS, { id: 3, branchId: 1 });
    const keToan = makeAuthUser(ROLES.ACCOUNTANT, { id: 5 });
    const created = await service.createOperatingExpense({
      authUser: bepSg,
      payload: {
        category: "OTHER_OPERATING",
        expense_date: "2026-12-21",
        amount_vnd: 50000,
        funding_source: "EXTERNAL_OUT_OF_POCKET",
      },
    });

    await expect(
      service.rejectOperatingExpense({
        authUser: keToan,
        id: created.id,
        payload: { reason: "   " },
      }),
    ).rejects.toMatchObject({ code: "BIZ-010" });

    const rejected = await service.rejectOperatingExpense({
      authUser: keToan,
      id: created.id,
      payload: { reason: "Thiếu hóa đơn chứng từ" },
    });
    expect(rejected.status).toBe("REJECTED");
    expect(rejected.rejection_reason).toBe("Thiếu hóa đơn chứng từ");
    expect(state.audits.some((a) => a.actionType === AUDIT_ACTIONS.OPERATING_EXPENSE_REJECTED)).toBe(
      true,
    );
  });

  it("E5/E6: chặn chéo chi nhánh, chặn vai trò không có quyền và ghi AUTH_DENIED (AUTH-002)", async () => {
    const { service, state } = createInMemoryHarness();
    const bepSg = makeAuthUser(ROLES.BRANCH_OPS, { id: 3, branchId: 1 });
    const sale = makeAuthUser(ROLES.SALE_CSKH, { id: 2, branchId: 1 });
    const shipper = makeAuthUser(ROLES.SHIPPER, { id: 4, branchId: 1 });
    const keToan = makeAuthUser(ROLES.ACCOUNTANT, { id: 5 });

    // E5: BRANCH_OPS SG lập phiếu cho Bảo Lộc (branch_id = 2)
    await expect(
      service.createOperatingExpense({
        authUser: bepSg,
        payload: {
          branch_id: 2,
          category: "DELIVERY_FUEL",
          expense_date: "2026-12-21",
          amount_vnd: 150000,
          funding_source: "EXTERNAL_OUT_OF_POCKET",
        },
      }),
    ).rejects.toMatchObject({ code: "AUTH-002" });

    // Sale & Shipper không xem được
    await expect(
      service.listOperatingExpenses({ authUser: sale, query: {} }),
    ).rejects.toMatchObject({ code: "AUTH-002" });
    await expect(
      service.listOperatingExpenses({ authUser: shipper, query: {} }),
    ).rejects.toMatchObject({ code: "AUTH-002" });

    // Kế toán không được lập phiếu
    await expect(
      service.createOperatingExpense({
        authUser: keToan,
        payload: {
          branch_id: 1,
          category: "DELIVERY_FUEL",
          expense_date: "2026-12-21",
          amount_vnd: 150000,
          funding_source: "EXTERNAL_OUT_OF_POCKET",
        },
      }),
    ).rejects.toMatchObject({ code: "AUTH-002" });

    // Vai trò bị cấm gửi payload lỗi vẫn nhận AUTH-002 (không lọt VAL-001/VAL-003)
    await expect(
      service.createOperatingExpense({
        authUser: keToan,
        payload: {
          branch_id: 1,
          category: "INVALID",
          expense_date: "2026-12-21",
          amount_vnd: 0,
          funding_source: "BRANCH_FUND",
        },
      }),
    ).rejects.toMatchObject({ code: "AUTH-002" });
    await expect(
      service.createOperatingExpense({
        authUser: sale,
        payload: {
          category: "INVALID",
          expense_date: "2026-12-21",
          amount_vnd: 0,
          funding_source: "BRANCH_FUND",
        },
      }),
    ).rejects.toMatchObject({ code: "AUTH-002" });

    // BRANCH_OPS SG gửi payload lỗi cho chi nhánh Bảo Lộc → vẫn AUTH-002 trước val
    await expect(
      service.createOperatingExpense({
        authUser: bepSg,
        payload: {
          branch_id: 2,
          category: "INVALID",
          expense_date: "2026-12-21",
          amount_vnd: 0,
          funding_source: "BRANCH_FUND",
        },
      }),
    ).rejects.toMatchObject({ code: "AUTH-002" });

    // BRANCH_OPS không được duyệt/từ chối (E6)
    const created = await service.createOperatingExpense({
      authUser: bepSg,
      payload: {
        category: "DELIVERY_FUEL",
        expense_date: "2026-12-21",
        amount_vnd: 150000,
        funding_source: "EXTERNAL_OUT_OF_POCKET",
      },
    });
    await expect(
      service.approveOperatingExpense({ authUser: bepSg, id: created.id }),
    ).rejects.toMatchObject({ code: "AUTH-002" });
    await expect(
      service.rejectOperatingExpense({
        authUser: bepSg,
        id: created.id,
        payload: { reason: "Tự từ chối" },
      }),
    ).rejects.toMatchObject({ code: "AUTH-002" });

    expect(state.audits.filter((a) => a.actionType === AUDIT_ACTIONS.AUTH_DENIED).length).toBe(9);
  });

  it("E7 / TC-119: cờ missing_electricity_or_fuel_in_month độc lập với bộ lọc status/category/from/to", async () => {
    const { service } = createInMemoryHarness();
    const bepSg = makeAuthUser(ROLES.BRANCH_OPS, { id: 3, branchId: 1 });
    const keToan = makeAuthUser(ROLES.ACCOUNTANT, { id: 5 });

    // Chưa có điện/xăng trong tháng
    const emptyRes = await service.listOperatingExpenses({ authUser: keToan, query: { branchId: 1 } });
    expect(emptyRes.summary.missing_electricity_or_fuel_in_month).toBe(true);

    // Chỉ có xăng → vẫn thiếu điện
    await service.createOperatingExpense({
      authUser: bepSg,
      payload: {
        category: "DELIVERY_FUEL",
        expense_date: "2026-12-21",
        amount_vnd: 150000,
        funding_source: "EXTERNAL_OUT_OF_POCKET",
      },
    });
    const onlyFuel = await service.listOperatingExpenses({
      authUser: keToan,
      query: { branchId: 1, category: "OTHER_OPERATING" },
    });
    expect(onlyFuel.summary.missing_electricity_or_fuel_in_month).toBe(true);

    // Thêm điện → đủ cả 2, dù đang lọc status=REJECTED và khoảng ngày không khớp
    await service.createOperatingExpense({
      authUser: bepSg,
      payload: {
        category: "FRIDGE_ELECTRICITY",
        expense_date: "2026-12-21",
        amount_vnd: 300000,
        funding_source: "EXTERNAL_OUT_OF_POCKET",
      },
    });
    const independentRes = await service.listOperatingExpenses({
      authUser: keToan,
      query: {
        branchId: 1,
        status: "REJECTED",
        category: "OTHER_OPERATING",
        from: "2020-01-01",
        to: "2020-01-31",
      },
    });
    expect(independentRes.data).toHaveLength(0);
    expect(independentRes.summary.missing_electricity_or_fuel_in_month).toBe(false);
  });

  it("Duyệt trùng phiếu đã xử lý → 409 BIZ-015; rollback toàn bộ khi ghi sổ quỹ lỗi", async () => {
    const { service, state, seedOpeningBalance } = createInMemoryHarness();
    seedOpeningBalance(1, "CASH", 500000);
    const bepSg = makeAuthUser(ROLES.BRANCH_OPS, { id: 3, branchId: 1 });
    const keToan = makeAuthUser(ROLES.ACCOUNTANT, { id: 5 });

    const created = await service.createOperatingExpense({
      authUser: bepSg,
      payload: {
        category: "DELIVERY_FUEL",
        expense_date: "2026-12-21",
        amount_vnd: 150000,
        funding_source: "BRANCH_FUND",
        payment_channel: "CASH",
      },
    });

    // Giả lập lỗi ghi cashbook → toàn bộ transaction phải rollback
    state.failCashbookInsert = true;
    await expect(
      service.approveOperatingExpense({ authUser: keToan, id: created.id }),
    ).rejects.toThrow();
    state.failCashbookInsert = false;
    expect(state.expenses[0].status).toBe("PENDING_APPROVAL");
    expect(state.cashbook.filter((c) => c.source_type === "OPERATING_EXPENSE")).toHaveLength(0);

    // Duyệt thành công lần đầu
    await service.approveOperatingExpense({ authUser: keToan, id: created.id });
    // Duyệt lại lần 2 → 409 BIZ-015
    await expect(
      service.approveOperatingExpense({ authUser: keToan, id: created.id }),
    ).rejects.toMatchObject({ code: "BIZ-015" });
    // Từ chối phiếu đã duyệt → 409 BIZ-015
    await expect(
      service.rejectOperatingExpense({
        authUser: keToan,
        id: created.id,
        payload: { reason: "Đổi ý" },
      }),
    ).rejects.toMatchObject({ code: "BIZ-015" });
  });

  it("TD-022: chặn gửi đúp phiếu chi vận hành trong cửa sổ ngắn → 409 BIZ-015", async () => {
    const { service, state, operatingExpenseRepository } = createInMemoryHarness();
    operatingExpenseRepository.findRecentDuplicateOperatingExpense = async (params) =>
      state.expenses.find(
        (e) =>
          !e.deleted_at &&
          e.branch_id === params.branchId &&
          e.category === params.category &&
          e.expense_date === params.expenseDate &&
          e.amount_vnd === params.amountVnd &&
          e.funding_source === params.fundingSource &&
          e.payment_channel === params.paymentChannel &&
          e.status === "PENDING_APPROVAL",
      ) ?? null;

    const bepSg = makeAuthUser(ROLES.BRANCH_OPS, { id: 3, branchId: 1 });
    const payload = {
      category: "DELIVERY_FUEL",
      expense_date: "2026-12-21",
      amount_vnd: 150000,
      funding_source: "EXTERNAL_OUT_OF_POCKET",
      payment_channel: "CASH",
    };

    const first = await service.createOperatingExpense({ authUser: bepSg, payload });
    expect(first.status).toBe("PENDING_APPROVAL");

    await expect(
      service.createOperatingExpense({ authUser: bepSg, payload }),
    ).rejects.toMatchObject({ code: "BIZ-015" });
    expect(state.expenses).toHaveLength(1);
  });

  it("TD-022: approveOperatingExpense ánh xạ 23505 từ cashbook sang 409 BIZ-015", async () => {
    const { service, seedOpeningBalance, cashbookRepository } = createInMemoryHarness();
    seedOpeningBalance(1, "CASH", 500000);
    cashbookRepository.insertCashbookEntry = async () => {
      const err = new Error("duplicate key");
      err.code = "23505";
      throw err;
    };

    const bepSg = makeAuthUser(ROLES.BRANCH_OPS, { id: 3, branchId: 1 });
    const keToan = makeAuthUser(ROLES.ACCOUNTANT, { id: 5 });
    const created = await service.createOperatingExpense({
      authUser: bepSg,
      payload: {
        category: "DELIVERY_FUEL",
        expense_date: "2026-12-21",
        amount_vnd: 150000,
        funding_source: "BRANCH_FUND",
        payment_channel: "CASH",
      },
    });

    await expect(
      service.approveOperatingExpense({ authUser: keToan, id: created.id }),
    ).rejects.toMatchObject({ code: "BIZ-015" });
  });
});
