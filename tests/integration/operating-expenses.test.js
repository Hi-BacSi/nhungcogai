/**
 * Integration test UC-29 — Chi phí vận hành chi nhánh (`/api/operating-expenses`).
 *
 * Đáp án tính tay chốt trước khi viết test:
 *  - TC-115: quỹ Sài Gòn (CASH) đầu kỳ 500.000 đ − Tiền xăng tự đi ship 150.000 đ
 *    (BRANCH_FUND, CASH) sau khi Kế toán duyệt = 350.000 đ; tổng chi phí vận hành Sài Gòn
 *    tăng đúng 150.000 đ.
 */

import { describe, expect, it } from "vitest";
import request from "supertest";

import { createApp } from "../../src/api/app.js";
import { AUDIT_ACTIONS, ROLES, SCOPE_TYPES } from "../../src/api/config/roles.js";
import { hashPassword } from "../../src/api/lib/password.js";

const TEST_JWT_SECRET = "test-key-operating-exp-".padEnd(36, "0");

async function buildOperatingExpenseHarness() {
  const passwordHash = await hashPassword("MatKhauTest@123", 4);

  const users = new Map([
    [
      "1",
      {
        id: 1,
        username: "admin@local",
        full_name: "Chủ Shop",
        password_hash: passwordHash,
        is_active: true,
        failed_login_attempts: 0,
        locked_until_at: null,
        assignments: [
          {
            role_code: ROLES.ADMIN,
            role_name: "Chủ shop",
            scope_type: SCOPE_TYPES.GLOBAL,
            branch_id: null,
          },
        ],
      },
    ],
    [
      "2",
      {
        id: 2,
        username: "sale.sg@local",
        full_name: "Sale Sài Gòn",
        password_hash: passwordHash,
        is_active: true,
        failed_login_attempts: 0,
        locked_until_at: null,
        assignments: [
          {
            role_code: ROLES.SALE_CSKH,
            role_name: "Sale SG",
            scope_type: SCOPE_TYPES.BRANCH,
            branch_id: 1,
          },
        ],
      },
    ],
    [
      "3",
      {
        id: 3,
        username: "bep.sg@local",
        full_name: "Bếp Sài Gòn",
        password_hash: passwordHash,
        is_active: true,
        failed_login_attempts: 0,
        locked_until_at: null,
        assignments: [
          {
            role_code: ROLES.BRANCH_OPS,
            role_name: "Vận hành SG",
            scope_type: SCOPE_TYPES.BRANCH,
            branch_id: 1,
          },
        ],
      },
    ],
    [
      "4",
      {
        id: 4,
        username: "shipper.sg@local",
        full_name: "Shipper Sài Gòn",
        password_hash: passwordHash,
        is_active: true,
        failed_login_attempts: 0,
        locked_until_at: null,
        assignments: [
          {
            role_code: ROLES.SHIPPER,
            role_name: "Giao hàng SG",
            scope_type: SCOPE_TYPES.BRANCH,
            branch_id: 1,
          },
        ],
      },
    ],
    [
      "5",
      {
        id: 5,
        username: "ketoan@local",
        full_name: "Kế toán",
        password_hash: passwordHash,
        is_active: true,
        failed_login_attempts: 0,
        locked_until_at: null,
        assignments: [
          {
            role_code: ROLES.ACCOUNTANT,
            role_name: "Kế toán",
            scope_type: SCOPE_TYPES.GLOBAL,
            branch_id: null,
          },
        ],
      },
    ],
  ]);

  const sessions = new Map();
  let nextSessionId = 1;
  let nextId = 1000;

  const state = {
    branches: [
      { id: 1, code: "SG", name: "Sài Gòn", status: "ACTIVE", deleted_at: null },
      { id: 2, code: "BL", name: "Bảo Lộc", status: "ACTIVE", deleted_at: null },
    ],
    expenses: [],
    cashbookEntries: [],
    audits: [],
  };

  function seedOpeningBalance(branchId, channel, amountVnd) {
    state.cashbookEntries.push({
      id: nextId++,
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

  const authRepository = {
    async findUserByUsername(username) {
      return [...users.values()].find((u) => u.username === username) ?? null;
    },
    async findUserById(id) {
      return users.get(String(id)) ?? null;
    },
    async findActiveAssignmentsByUserId(id) {
      return users.get(String(id))?.assignments ?? [];
    },
    async resetFailedLogin() {},
    async incrementFailedLogin() {},
    async createSession({ userId, tokenHash, expiresAt }) {
      const s = {
        id: nextSessionId++,
        user_id: userId,
        token_hash: tokenHash,
        expires_at: expiresAt,
        revoked_at: null,
        created_at: new Date(),
      };
      sessions.set(String(s.id), s);
      return s;
    },
    async findSessionById(id) {
      return sessions.get(String(id)) ?? null;
    },
    async findSessionByTokenHash(h) {
      return [...sessions.values()].find((s) => s.token_hash === h) ?? null;
    },
    async rotateSessionToken() {
      return true;
    },
    async revokeSessionById() {},
  };

  const branchRepository = {
    async listBranches({ allowedBranchIds, isGlobal, page = 1, limit = 20 }) {
      let rows = [...state.branches];
      if (!isGlobal) {
        const allowed = (allowedBranchIds ?? []).map(Number);
        rows = rows.filter((b) => allowed.includes(b.id));
      }
      const total = rows.length;
      const start = (page - 1) * limit;
      return { rows: rows.slice(start, start + limit), total };
    },
  };

  const auditLogRepository = {
    async recordAuditLog(entry) {
      state.audits.push({ id: nextId++, ...entry });
      return { id: nextId - 1 };
    },
  };

  const cashbookRepository = {
    async getBranchBalancesForCheck(branchId) {
      const rows = state.cashbookEntries.filter(
        (e) => e.branch_id === Number(branchId) && !e.deleted_at,
      );
      const CASH = rows
        .filter((r) => r.payment_channel === "CASH")
        .reduce((acc, r) => acc + (r.direction === "IN" ? r.amount_vnd : -r.amount_vnd), 0);
      const BANK_TRANSFER = rows
        .filter((r) => r.payment_channel === "BANK_TRANSFER")
        .reduce((acc, r) => acc + (r.direction === "IN" ? r.amount_vnd : -r.amount_vnd), 0);
      return { CASH, BANK_TRANSFER, total_vnd: CASH + BANK_TRANSFER };
    },
    async getCashbookSummary({ branchIds, isGlobal, branchId, fromIso, toExclusiveIso }) {
      const inScope = (entry) => {
        if (branchId != null) return entry.branch_id === Number(branchId);
        if (!isGlobal) {
          const allowed = (branchIds ?? []).map(Number);
          return allowed.includes(entry.branch_id);
        }
        return true;
      };
      const entries = state.cashbookEntries.filter((e) => !e.deleted_at && inScope(e));
      const beforeTo = entries.filter((e) => e.occurred_at < toExclusiveIso);
      const CASH = beforeTo
        .filter((e) => e.payment_channel === "CASH")
        .reduce((acc, e) => acc + (e.direction === "IN" ? e.amount_vnd : -e.amount_vnd), 0);
      const BANK_TRANSFER = beforeTo
        .filter((e) => e.payment_channel === "BANK_TRANSFER")
        .reduce((acc, e) => acc + (e.direction === "IN" ? e.amount_vnd : -e.amount_vnd), 0);
      const period = entries.filter(
        (e) => e.occurred_at >= fromIso && e.occurred_at < toExclusiveIso,
      );
      const inflow_vnd = period
        .filter((e) => e.direction === "IN")
        .reduce((acc, e) => acc + e.amount_vnd, 0);
      const outflow_vnd = period
        .filter((e) => e.direction === "OUT")
        .reduce((acc, e) => acc + e.amount_vnd, 0);
      const branchCode =
        branchId != null
          ? state.branches.find((b) => b.id === Number(branchId))?.code ?? "ALL"
          : "ALL";
      return {
        branch_code: branchCode,
        balances: { CASH, BANK_TRANSFER, total_vnd: CASH + BANK_TRANSFER },
        period_totals: { inflow_vnd, outflow_vnd },
        latest_remittance_variance_vnd: 0,
      };
    },
    async listCashbookEntries({
      branchIds,
      isGlobal,
      branchId,
      sourceType,
      fromIso,
      toExclusiveIso,
      page = 1,
      limit = 20,
    }) {
      let rows = state.cashbookEntries.filter(
        (e) => !e.deleted_at && e.occurred_at >= fromIso && e.occurred_at < toExclusiveIso,
      );
      if (branchId != null) rows = rows.filter((e) => e.branch_id === Number(branchId));
      else if (!isGlobal) {
        const allowed = (branchIds ?? []).map(Number);
        rows = rows.filter((e) => allowed.includes(e.branch_id));
      }
      if (sourceType) rows = rows.filter((e) => e.source_type === sourceType);
      const start = (page - 1) * limit;
      return { data: rows.slice(start, start + limit), total: rows.length };
    },
    async insertCashbookEntry(row) {
      if (!Number.isInteger(row.amountVnd) || row.amountVnd <= 0) return null;
      const entry = {
        id: nextId++,
        branch_id: Number(row.branchId),
        created_by_user_id: Number(row.createdByUserId),
        direction: row.direction,
        payment_channel: row.paymentChannel,
        source_type: row.sourceType,
        source_id: row.sourceId ?? null,
        amount_vnd: row.amountVnd,
        occurred_at: row.occurredAt ?? new Date().toISOString(),
        note: row.note ?? null,
        deleted_at: null,
        created_at: new Date().toISOString(),
      };
      state.cashbookEntries.push(entry);
      return entry;
    },
  };

  // Hàng đợi transaction mô phỏng khóa dòng `operating_expenses FOR UPDATE`
  let txQueue = Promise.resolve();

  function snapshot() {
    return {
      expenses: state.expenses.map((e) => ({ ...e })),
      cashbookEntries: state.cashbookEntries.map((c) => ({ ...c })),
      audits: [...state.audits],
    };
  }

  function restore(snap) {
    state.expenses = snap.expenses;
    state.cashbookEntries = snap.cashbookEntries;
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
        const cu = users.get(String(e.created_by_user_id));
        const ru = e.reviewed_by_user_id ? users.get(String(e.reviewed_by_user_id)) : null;
        return {
          ...e,
          branch_code: b?.code ?? null,
          branch_name: b?.name ?? null,
          created_by_name: cu?.full_name ?? null,
          reviewed_by_name: ru?.full_name ?? null,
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
      const creator = users.get(String(row.createdByUserId));
      const created = {
        id: nextId++,
        branch_id: row.branchId,
        branch_code: branch?.code ?? null,
        branch_name: branch?.name ?? null,
        created_by_user_id: row.createdByUserId,
        created_by_name: creator?.full_name ?? null,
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
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        deleted_at: null,
      };
      state.expenses.push(created);
      return { ...created };
    },
    async findOperatingExpenseById(id, _client, { forUpdate = false } = {}) {
      void forUpdate;
      const found = state.expenses.find((e) => e.id === Number(id) && !e.deleted_at);
      if (!found) return null;
      const b = state.branches.find((item) => item.id === found.branch_id);
      const cu = users.get(String(found.created_by_user_id));
      const ru = found.reviewed_by_user_id ? users.get(String(found.reviewed_by_user_id)) : null;
      return {
        ...found,
        branch_code: b?.code ?? null,
        branch_name: b?.name ?? null,
        created_by_name: cu?.full_name ?? null,
        reviewed_by_name: ru?.full_name ?? null,
      };
    },
    async updateOperatingExpenseReview({ id, status, reviewedByUserId, rejectionReason = null }) {
      const found = state.expenses.find((e) => e.id === Number(id) && !e.deleted_at);
      if (!found) return null;
      found.status = status;
      found.reviewed_by_user_id = reviewedByUserId;
      found.rejection_reason = rejectionReason;
      found.reviewed_at = new Date().toISOString();
      found.updated_at = new Date().toISOString();
      return { ...found };
    },
  };

  const app = createApp({
    jwtSecret: TEST_JWT_SECRET,
    passwordRounds: 4,
    authRepository,
    branchRepository,
    auditLogRepository,
    cashbookRepository,
    operatingExpenseRepository,
  });

  async function loginAs(username) {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ username, password: "MatKhauTest@123" });
    expect(res.status).toBe(200);
    const cookies = res.headers["set-cookie"] ?? [];
    return cookies.map((c) => c.split(";")[0]).join("; ");
  }

  return { app, loginAs, state, seedOpeningBalance };
}

describe("UC-29 — Chi phí vận hành chi nhánh (integration)", () => {
  it("401 AUTH-001 khi chưa đăng nhập trên mọi endpoint UC-29", async () => {
    const { app } = await buildOperatingExpenseHarness();

    for (const req of [
      request(app).get("/api/operating-expenses"),
      request(app).post("/api/operating-expenses").send({}),
      request(app).post("/api/operating-expenses/1/approve"),
      request(app).post("/api/operating-expenses/1/reject").send({ reason: "Thiếu chứng từ" }),
    ]) {
      const res = await req;
      expect(res.status).toBe(401);
      expect(res.body.code).toBe("AUTH-001");
    }
  });

  it("TC-115: BRANCH_OPS SG lập phiếu Tiền xăng tự đi ship 150.000 đ (BRANCH_FUND, CASH) → Kế toán duyệt: quỹ SG giảm đúng 150.000 đ", async () => {
    const { app, loginAs, state, seedOpeningBalance } = await buildOperatingExpenseHarness();
    seedOpeningBalance(1, "CASH", 500000);
    const bepSg = await loginAs("bep.sg@local");
    const keToan = await loginAs("ketoan@local");
    const today = new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);

    const createRes = await request(app)
      .post("/api/operating-expenses")
      .set("Cookie", bepSg)
      .send({
        category: "DELIVERY_FUEL",
        expense_date: today,
        amount_vnd: 150000,
        funding_source: "BRANCH_FUND",
        payment_channel: "CASH",
        note: "Đổ xăng giao đơn nội thành",
      });
    expect(createRes.status).toBe(201);
    expect(createRes.body.status).toBe("PENDING_APPROVAL");
    expect(createRes.body.branch_id).toBe(1);
    expect(createRes.body.amount_vnd).toBe(150000);

    const approveRes = await request(app)
      .post(`/api/operating-expenses/${createRes.body.id}/approve`)
      .set("Cookie", keToan);
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.status).toBe("APPROVED");
    expect(approveRes.body.cashbook_entry_id).toBeTruthy();

    // Quỹ SG: 500.000 − 150.000 = 350.000 đ
    const balancesRes = await request(app)
      .get("/api/cashbook/summary?branch_id=1")
      .set("Cookie", keToan);
    expect(balancesRes.status).toBe(200);
    expect(balancesRes.body.balances.CASH).toBe(350000);

    const entriesRes = await request(app)
      .get("/api/cashbook/entries?branch_id=1&source_type=OPERATING_EXPENSE")
      .set("Cookie", keToan);
    expect(entriesRes.status).toBe(200);
    expect(entriesRes.body.data).toHaveLength(1);
    expect(entriesRes.body.data[0]).toMatchObject({
      direction: "OUT",
      source_type: "OPERATING_EXPENSE",
      source_id: createRes.body.id,
      amount_vnd: 150000,
    });

    // Tổng chi phí vận hành Sài Gòn tăng đúng 150.000 đ
    const listRes = await request(app)
      .get("/api/operating-expenses?branch_id=1")
      .set("Cookie", keToan);
    expect(listRes.status).toBe(200);
    expect(listRes.body.summary.approved_amount_vnd).toBe(150000);
    expect(state.audits.some((a) => a.actionType === AUDIT_ACTIONS.OPERATING_EXPENSE_CREATED)).toBe(true);
    expect(state.audits.some((a) => a.actionType === AUDIT_ACTIONS.OPERATING_EXPENSE_APPROVED)).toBe(true);
  });

  it("TC-116: tiền chi ≤ 0 bị từ chối (422 VAL-003) và Sale & CSKH cố duyệt → 403 AUTH-002, phiếu vẫn Chờ duyệt", async () => {
    const { app, loginAs } = await buildOperatingExpenseHarness();
    const bepSg = await loginAs("bep.sg@local");
    const sale = await loginAs("sale.sg@local");
    const today = new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);

    for (const badAmount of [0, -10000]) {
      const res = await request(app)
        .post("/api/operating-expenses")
        .set("Cookie", bepSg)
        .send({
          category: "DELIVERY_FUEL",
          expense_date: today,
          amount_vnd: badAmount,
          funding_source: "EXTERNAL_OUT_OF_POCKET",
        });
      expect(res.status).toBe(422);
      expect(res.body.code).toBe("VAL-003");
    }

    const created = await request(app)
      .post("/api/operating-expenses")
      .set("Cookie", bepSg)
      .send({
        category: "DELIVERY_FUEL",
        expense_date: today,
        amount_vnd: 150000,
        funding_source: "EXTERNAL_OUT_OF_POCKET",
      });
    expect(created.status).toBe(201);

    const denied = await request(app)
      .post(`/api/operating-expenses/${created.body.id}/approve`)
      .set("Cookie", sale);
    expect(denied.status).toBe(403);
    expect(denied.body.code).toBe("AUTH-002");

    const list = await request(app).get("/api/operating-expenses").set("Cookie", bepSg);
    expect(list.status).toBe(200);
    expect(list.body.data[0].status).toBe("PENDING_APPROVAL");
  });

  it("TC-117 / E5: BRANCH_OPS SG cố lập phiếu chi cho Bảo Lộc → 403 AUTH-002 + AUTH_DENIED", async () => {
    const { app, loginAs, state } = await buildOperatingExpenseHarness();
    const bepSg = await loginAs("bep.sg@local");
    const today = new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);

    const res = await request(app)
      .post("/api/operating-expenses")
      .set("Cookie", bepSg)
      .send({
        branch_id: 2,
        category: "DELIVERY_FUEL",
        expense_date: today,
        amount_vnd: 150000,
        funding_source: "EXTERNAL_OUT_OF_POCKET",
      });
    expect(res.status).toBe(403);
    expect(res.body.code).toBe("AUTH-002");
    expect(state.expenses).toHaveLength(0);
    expect(state.audits.some((a) => a.actionType === AUDIT_ACTIONS.AUTH_DENIED)).toBe(true);
  });

  it("TC-118 / E4: Kế toán từ chối phiếu mà bỏ trống lý do → 422 BIZ-010, phiếu vẫn Chờ duyệt", async () => {
    const { app, loginAs, state } = await buildOperatingExpenseHarness();
    const bepSg = await loginAs("bep.sg@local");
    const keToan = await loginAs("ketoan@local");
    const today = new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);

    const created = await request(app)
      .post("/api/operating-expenses")
      .set("Cookie", bepSg)
      .send({
        category: "PACKAGING_SUPPLIES",
        expense_date: today,
        amount_vnd: 80000,
        funding_source: "EXTERNAL_OUT_OF_POCKET",
      });
    expect(created.status).toBe(201);

    for (const body of [{}, { reason: "" }, { reason: "   " }]) {
      const res = await request(app)
        .post(`/api/operating-expenses/${created.body.id}/reject`)
        .set("Cookie", keToan)
        .send(body);
      expect(res.status).toBe(422);
      expect(res.body.code).toBe("BIZ-010");
    }
    expect(state.expenses[0].status).toBe("PENDING_APPROVAL");

    const ok = await request(app)
      .post(`/api/operating-expenses/${created.body.id}/reject`)
      .set("Cookie", keToan)
      .send({ reason: "Thiếu hóa đơn chứng từ" });
    expect(ok.status).toBe(200);
    expect(ok.body.status).toBe("REJECTED");
    expect(ok.body.rejection_reason).toBe("Thiếu hóa đơn chứng từ");
    expect(state.audits.some((a) => a.actionType === AUDIT_ACTIONS.OPERATING_EXPENSE_REJECTED)).toBe(true);
  });

  it("TC-119 / E7: cảnh báo Tháng này chưa ghi nhận chi phí điện/xăng độc lập với bộ lọc danh sách", async () => {
    const { app, loginAs } = await buildOperatingExpenseHarness();
    const bepSg = await loginAs("bep.sg@local");
    const keToan = await loginAs("ketoan@local");
    const today = new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);

    const initial = await request(app)
      .get("/api/operating-expenses?branch_id=1")
      .set("Cookie", keToan);
    expect(initial.status).toBe(200);
    expect(initial.body.summary.missing_electricity_or_fuel_in_month).toBe(true);

    // Ghi 1 phiếu xăng (chưa có điện) → vẫn bật cảnh báo dù lọc category khác
    await request(app)
      .post("/api/operating-expenses")
      .set("Cookie", bepSg)
      .send({
        category: "DELIVERY_FUEL",
        expense_date: today,
        amount_vnd: 150000,
        funding_source: "EXTERNAL_OUT_OF_POCKET",
      });

    const stillMissing = await request(app)
      .get("/api/operating-expenses?branch_id=1&category=OTHER_OPERATING&from=2020-01-01&to=2020-01-31")
      .set("Cookie", keToan);
    expect(stillMissing.status).toBe(200);
    expect(stillMissing.body.data).toHaveLength(0);
    expect(stillMissing.body.summary.missing_electricity_or_fuel_in_month).toBe(true);

    // Ghi thêm phiếu điện → đủ cả 2 → tắt cảnh báo kể cả khi đang lọc status=REJECTED
    await request(app)
      .post("/api/operating-expenses")
      .set("Cookie", bepSg)
      .send({
        category: "FRIDGE_ELECTRICITY",
        expense_date: today,
        amount_vnd: 250000,
        funding_source: "EXTERNAL_OUT_OF_POCKET",
      });

    const notMissing = await request(app)
      .get("/api/operating-expenses?branch_id=1&status=REJECTED")
      .set("Cookie", keToan);
    expect(notMissing.status).toBe(200);
    expect(notMissing.body.data).toHaveLength(0);
    expect(notMissing.body.summary.missing_electricity_or_fuel_in_month).toBe(false);
  });

  it("403 AUTH-002 theo 5 vai trò (SHIPPER, ACCOUNTANT tạo phiếu, BRANCH_OPS duyệt/từ chối, xem chéo chi nhánh)", async () => {
    const { app, loginAs } = await buildOperatingExpenseHarness();
    const admin = await loginAs("admin@local");
    const bepSg = await loginAs("bep.sg@local");
    const shipper = await loginAs("shipper.sg@local");
    const keToan = await loginAs("ketoan@local");
    const today = new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);

    // SHIPPER không xem được
    const shipperList = await request(app).get("/api/operating-expenses").set("Cookie", shipper);
    expect(shipperList.status).toBe(403);
    expect(shipperList.body.code).toBe("AUTH-002");

    // Kế toán không lập phiếu (kể cả gửi payload lỗi vẫn 403 AUTH-002 + AUTH_DENIED)
    const keToanCreate = await request(app)
      .post("/api/operating-expenses")
      .set("Cookie", keToan)
      .send({
        branch_id: 1,
        category: "INVALID",
        expense_date: today,
        amount_vnd: 0,
        funding_source: "BRANCH_FUND",
      });
    expect(keToanCreate.status).toBe(403);
    expect(keToanCreate.body.code).toBe("AUTH-002");

    // BRANCH_OPS SG gửi payload lỗi cho chi nhánh Bảo Lộc → vẫn 403 AUTH-002 + AUTH_DENIED
    const crossInvalidCreate = await request(app)
      .post("/api/operating-expenses")
      .set("Cookie", bepSg)
      .send({
        branch_id: 2,
        category: "INVALID",
        expense_date: today,
        amount_vnd: 0,
        funding_source: "BRANCH_FUND",
      });
    expect(crossInvalidCreate.status).toBe(403);
    expect(crossInvalidCreate.body.code).toBe("AUTH-002");

    // BRANCH_OPS xem chi nhánh khác → 403
    const crossRead = await request(app)
      .get("/api/operating-expenses?branch_id=2")
      .set("Cookie", bepSg);
    expect(crossRead.status).toBe(403);
    expect(crossRead.body.code).toBe("AUTH-002");

    // Tạo phiếu hợp lệ rồi thử BRANCH_OPS duyệt & từ chối
    const created = await request(app)
      .post("/api/operating-expenses")
      .set("Cookie", bepSg)
      .send({
        category: "DELIVERY_FUEL",
        expense_date: today,
        amount_vnd: 50000,
        funding_source: "EXTERNAL_OUT_OF_POCKET",
      });
    expect(created.status).toBe(201);

    const selfApprove = await request(app)
      .post(`/api/operating-expenses/${created.body.id}/approve`)
      .set("Cookie", bepSg);
    expect(selfApprove.status).toBe(403);
    expect(selfApprove.body.code).toBe("AUTH-002");

    const selfReject = await request(app)
      .post(`/api/operating-expenses/${created.body.id}/reject`)
      .set("Cookie", bepSg)
      .send({ reason: "Tự từ chối" });
    expect(selfReject.status).toBe(403);
    expect(selfReject.body.code).toBe("AUTH-002");

    // Admin toàn quyền xem toàn hệ thống
    const adminList = await request(app).get("/api/operating-expenses").set("Cookie", admin);
    expect(adminList.status).toBe(200);
  });

  it("Biên chuỗi 500/501 ký tự ở note và reason; VAL-001/VAL-004/VAL-005/APP-002/BIZ-015", async () => {
    const { app, loginAs, seedOpeningBalance } = await buildOperatingExpenseHarness();
    seedOpeningBalance(1, "CASH", 500000);
    const bepSg = await loginAs("bep.sg@local");
    const keToan = await loginAs("ketoan@local");
    const today = new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
    const tomorrow = new Date(Date.now() + 7 * 3600 * 1000 + 86400000).toISOString().slice(0, 10);

    // 501 ký tự ở note → 400 VAL-001
    const longNote = await request(app)
      .post("/api/operating-expenses")
      .set("Cookie", bepSg)
      .send({
        category: "DELIVERY_FUEL",
        expense_date: today,
        amount_vnd: 100000,
        funding_source: "EXTERNAL_OUT_OF_POCKET",
        note: "a".repeat(501),
      });
    expect(longNote.status).toBe(400);
    expect(longNote.body.code).toBe("VAL-001");

    // 500 ký tự ở note → 201
    const okNote = await request(app)
      .post("/api/operating-expenses")
      .set("Cookie", bepSg)
      .send({
        category: "DELIVERY_FUEL",
        expense_date: today,
        amount_vnd: 100000,
        funding_source: "EXTERNAL_OUT_OF_POCKET",
        note: "a".repeat(500),
      });
    expect(okNote.status).toBe(201);

    // 501 ký tự ở reason → 400 VAL-001
    const longReason = await request(app)
      .post(`/api/operating-expenses/${okNote.body.id}/reject`)
      .set("Cookie", keToan)
      .send({ reason: "b".repeat(501) });
    expect(longReason.status).toBe(400);
    expect(longReason.body.code).toBe("VAL-001");

    // 500 ký tự ở reason → 200
    const okReason = await request(app)
      .post(`/api/operating-expenses/${okNote.body.id}/reject`)
      .set("Cookie", keToan)
      .send({ reason: "b".repeat(500) });
    expect(okReason.status).toBe(200);

    // E1 thiếu danh mục → 400 VAL-001
    const missingCat = await request(app)
      .post("/api/operating-expenses")
      .set("Cookie", bepSg)
      .send({
        expense_date: today,
        amount_vnd: 100000,
        funding_source: "EXTERNAL_OUT_OF_POCKET",
      });
    expect(missingCat.status).toBe(400);
    expect(missingCat.body.code).toBe("VAL-001");

    // E2 ngày tương lai → 422 VAL-004
    const future = await request(app)
      .post("/api/operating-expenses")
      .set("Cookie", bepSg)
      .send({
        category: "DELIVERY_FUEL",
        expense_date: tomorrow,
        amount_vnd: 100000,
        funding_source: "EXTERNAL_OUT_OF_POCKET",
      });
    expect(future.status).toBe(422);
    expect(future.body.code).toBe("VAL-004");

    // E3 vượt số dư quỹ CASH → 409 BIZ-015
    const overFund = await request(app)
      .post("/api/operating-expenses")
      .set("Cookie", bepSg)
      .send({
        category: "DELIVERY_FUEL",
        expense_date: today,
        amount_vnd: 600000,
        funding_source: "BRANCH_FUND",
        payment_channel: "CASH",
      });
    expect(overFund.status).toBe(409);
    expect(overFund.body.code).toBe("BIZ-015");

    // VAL-005 khoảng ngày ngược
    const badRange = await request(app)
      .get("/api/operating-expenses?from=2026-12-21&to=2026-12-01")
      .set("Cookie", keToan);
    expect(badRange.status).toBe(422);
    expect(badRange.body.code).toBe("VAL-005");

    // 404 APP-002 khi duyệt id không tồn tại
    const notFound = await request(app)
      .post("/api/operating-expenses/99999/approve")
      .set("Cookie", keToan);
    expect(notFound.status).toBe(404);
    expect(notFound.body.code).toBe("APP-002");
  });

  it("Gửi đúp 2 lệnh duyệt song song (Promise.all) → 1×200 + 1×409 BIZ-015, quỹ chỉ bị trừ đúng 1 lần", async () => {
    const { app, loginAs, state, seedOpeningBalance } = await buildOperatingExpenseHarness();
    seedOpeningBalance(1, "CASH", 500000);
    const bepSg = await loginAs("bep.sg@local");
    const keToan = await loginAs("ketoan@local");
    const today = new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);

    const created = await request(app)
      .post("/api/operating-expenses")
      .set("Cookie", bepSg)
      .send({
        category: "DELIVERY_FUEL",
        expense_date: today,
        amount_vnd: 150000,
        funding_source: "BRANCH_FUND",
        payment_channel: "CASH",
      });
    expect(created.status).toBe(201);

    const [res1, res2] = await Promise.all([
      request(app)
        .post(`/api/operating-expenses/${created.body.id}/approve`)
        .set("Cookie", keToan),
      request(app)
        .post(`/api/operating-expenses/${created.body.id}/approve`)
        .set("Cookie", keToan),
    ]);

    const statuses = [res1.status, res2.status].sort((a, b) => a - b);
    expect(statuses).toEqual([200, 409]);
    const conflict = res1.status === 409 ? res1 : res2;
    expect(conflict.body.code).toBe("BIZ-015");

    const outEntries = state.cashbookEntries.filter((e) => e.source_type === "OPERATING_EXPENSE");
    expect(outEntries).toHaveLength(1);
    expect(outEntries[0].amount_vnd).toBe(150000);

    const balances = state.cashbookEntries
      .filter((e) => e.branch_id === 1 && e.payment_channel === "CASH")
      .reduce((acc, e) => acc + (e.direction === "IN" ? e.amount_vnd : -e.amount_vnd), 0);
    expect(balances).toBe(350000); // 500.000 − 150.000 (chỉ trừ 1 lần)
  });

  it("Nguồn EXTERNAL_OUT_OF_POCKET khi duyệt không trừ quỹ và không tạo sổ quỹ", async () => {
    const { app, loginAs, state } = await buildOperatingExpenseHarness();
    const bepSg = await loginAs("bep.sg@local");
    const keToan = await loginAs("ketoan@local");
    const today = new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);

    const created = await request(app)
      .post("/api/operating-expenses")
      .set("Cookie", bepSg)
      .send({
        category: "OTHER_OPERATING",
        expense_date: today,
        amount_vnd: 200000,
        funding_source: "EXTERNAL_OUT_OF_POCKET",
      });
    expect(created.status).toBe(201);

    const approved = await request(app)
      .post(`/api/operating-expenses/${created.body.id}/approve`)
      .set("Cookie", keToan);
    expect(approved.status).toBe(200);
    expect(approved.body.status).toBe("APPROVED");
    expect(approved.body.cashbook_entry_id).toBeUndefined();
    expect(state.cashbookEntries).toHaveLength(0);
  });
});
