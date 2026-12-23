/**
 * Integration test UC-30 — Chi phí marketing theo chi nhánh (`/api/marketing-expenses`).
 *
 * Đáp án tính tay chốt trước khi viết test:
 *  - TC-120: Kế toán nhập `LABELS` 300.000 đ cho Sài Gòn (BRANCH_FUND, CASH)
 *    → marketing Sài Gòn tăng đúng 300.000 đ, Bảo Lộc giữ 0 đ; quỹ SG 500.000 → 200.000 đ.
 *  - TC-121: Không chọn chi nhánh phân bổ → 422 BIZ-016; `BRANCH_OPS` mở màn hình → 403 AUTH-002.
 *  - TC-122: Nhập 300.000 đ, phân bổ SG 200.000 đ, BL 0 đ → 422 BIZ-016, còn thiếu 100.000 đ.
 *  - Gửi đúp song song 2 POST BRANCH_FUND (quỹ chỉ đủ 1 lần 300.000 đ):
 *    → 1×201 + 1×409 BIZ-015, số dư quỹ giữ 0 đ (không âm).
 */

import { describe, expect, it } from "vitest";
import request from "supertest";

import { createApp } from "../../src/api/app.js";
import { AUDIT_ACTIONS, ROLES, SCOPE_TYPES } from "../../src/api/config/roles.js";
import { hashPassword } from "../../src/api/lib/password.js";

const TEST_JWT_SECRET = "test-key-marketing-exp-".padEnd(36, "0");

async function buildMarketingHarness() {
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
            scope_type: SCOPE_TYPES.BRANCH,
            branch_id: 1,
          },
        ],
      },
    ],
  ]);

  const sessions = new Map();
  let nextSessionId = 1;
  let nextId = 1000;
  let txQueue = Promise.resolve();

  const state = {
    branches: [
      { id: 1, code: "SG", name: "Sài Gòn", status: "ACTIVE", deleted_at: null },
      { id: 2, code: "BL", name: "Bảo Lộc", status: "NOT_OPENED", deleted_at: null },
    ],
    expenses: [],
    allocations: [],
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

  function snapshot() {
    return {
      expenses: state.expenses.map((e) => ({ ...e })),
      allocations: state.allocations.map((a) => ({ ...a })),
      cashbookEntries: state.cashbookEntries.map((c) => ({ ...c })),
      audits: [...state.audits],
    };
  }

  function restore(snap) {
    state.expenses = snap.expenses;
    state.allocations = snap.allocations;
    state.cashbookEntries = snap.cashbookEntries;
    state.audits = snap.audits;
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
      const start = (page - 1) * limit;
      return { rows: rows.slice(start, start + limit), total: rows.length };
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
    async insertCashbookEntry(entry) {
      const row = {
        id: nextId++,
        branch_id: entry.branchId,
        created_by_user_id: entry.createdByUserId,
        direction: entry.direction,
        payment_channel: entry.paymentChannel,
        source_type: entry.sourceType,
        source_id: entry.sourceId,
        amount_vnd: entry.amountVnd,
        occurred_at: new Date().toISOString(),
        note: entry.note ?? null,
        deleted_at: null,
        created_at: new Date().toISOString(),
      };
      state.cashbookEntries.push(row);
      return { ...row };
    },
  };

  const marketingExpenseRepository = {
    async withTransaction(fn) {
      // Mô phỏng tuần tự khóa dòng `branches FOR UPDATE` của PostgreSQL.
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
      const creator = users.get(String(row.createdByUserId));
      const created = {
        id: nextId++,
        created_by_user_id: row.createdByUserId,
        created_by_name: creator?.full_name ?? null,
        category: row.category,
        expense_date: row.expenseDate,
        total_amount_vnd: row.totalAmountVnd,
        funding_source: row.fundingSource,
        payment_channel: row.paymentChannel,
        note: row.note ?? null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        deleted_at: null,
      };
      state.expenses.push(created);
      return { ...created };
    },
    async insertAllocations({ marketingExpenseId, allocations }) {
      const inserted = allocations.map((alloc) => {
        const row = {
          id: nextId++,
          marketing_expense_id: marketingExpenseId,
          branch_id: alloc.branch_id,
          allocated_amount_vnd: alloc.allocated_amount_vnd,
          created_at: new Date().toISOString(),
          deleted_at: null,
        };
        state.allocations.push(row);
        return { ...row };
      });
      return inserted;
    },
    async listMarketingExpenses({
      branchId,
      category,
      fromYmd,
      toYmd,
      page = 1,
      limit = 20,
      restrictToBranch = false,
    }) {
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
      const isRestricted = restrictToBranch === true && branchId != null;
      const data = filtered.slice((page - 1) * limit, page * limit).map((e) => {
        const allocs = state.allocations
          .filter(
            (a) =>
              a.marketing_expense_id === e.id &&
              (!isRestricted || a.branch_id === Number(branchId)),
          )
          .map((a) => {
            const b = state.branches.find((item) => item.id === a.branch_id);
            return { ...a, branch_code: b?.code ?? null, branch_name: b?.name ?? null };
          });
        const totalAmountVnd = isRestricted
          ? allocs.reduce((acc, item) => acc + item.allocated_amount_vnd, 0)
          : e.total_amount_vnd;
        return { ...e, total_amount_vnd: totalAmountVnd, allocations: allocs };
      });
      const byBranchMap = new Map();
      for (const e of filtered) {
        for (const a of state.allocations.filter((x) => x.marketing_expense_id === e.id)) {
          if (branchId != null && a.branch_id !== Number(branchId)) continue;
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
      const byBranch = [...byBranchMap.values()];
      return {
        data,
        total: filtered.length,
        summary: {
          total_amount_vnd:
            branchId != null
              ? byBranch.reduce((acc, row) => acc + row.allocated_vnd, 0)
              : filtered.reduce((acc, e) => acc + e.total_amount_vnd, 0),
          by_branch: byBranch,
        },
      };
    },
  };

  const app = createApp({
    authRepository,
    branchRepository,
    auditLogRepository,
    cashbookRepository,
    marketingExpenseRepository,
    jwtSecret: TEST_JWT_SECRET,
    passwordRounds: 4,
    loginRateLimitOptions: { enabled: false },
    customerSearchRateLimitOptions: { enabled: false },
  });

  async function loginAs(username) {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ username, password: "MatKhauTest@123" });
    expect(res.status).toBe(200);
    return res.headers["set-cookie"];
  }

  return { app, state, seedOpeningBalance, loginAs };
}

describe("Checklist UC-30 — API Chi phí marketing theo chi nhánh (Integration)", () => {
  it("TC-120: Kế toán nhập In tem nhãn 300.000 đ cho Sài Gòn → marketing SG tăng 300.000 đ, BL giữ 0 đ", async () => {
    const { app, state, seedOpeningBalance, loginAs } = await buildMarketingHarness();
    seedOpeningBalance(1, "CASH", 500000);
    const accountant = await loginAs("ketoan@local");

    const res = await request(app)
      .post("/api/marketing-expenses")
      .set("Cookie", accountant)
      .send({
        category: "LABELS",
        expense_date: "2026-12-21",
        total_amount_vnd: 300000,
        funding_source: "BRANCH_FUND",
        payment_channel: "CASH",
        note: "In tem nhãn lô Tết",
        allocations: [{ branch_id: 1, allocated_amount_vnd: 300000 }],
      });

    expect(res.status).toBe(201);
    expect(res.body.total_amount_vnd).toBe(300000);
    expect(res.body.allocations).toHaveLength(1);
    expect(res.body.allocations[0].branch_code).toBe("SG");
    expect(res.body.allocations[0].allocated_amount_vnd).toBe(300000);

    const list = await request(app)
      .get("/api/marketing-expenses?from=2026-12-01&to=2026-12-21")
      .set("Cookie", accountant);
    expect(list.status).toBe(200);
    expect(list.body.summary.total_amount_vnd).toBe(300000);
    expect(list.body.summary.by_branch).toEqual([
      { branch_id: 1, branch_code: "SG", allocated_vnd: 300000 },
    ]);

    const sgOut = state.cashbookEntries.filter(
      (c) => c.branch_id === 1 && c.direction === "OUT" && c.source_type === "MARKETING_EXPENSE",
    );
    expect(sgOut).toHaveLength(1);
    expect(sgOut[0].amount_vnd).toBe(300000);
    expect(sgOut[0].source_id).toBe(res.body.allocations[0].id);

    const audit = state.audits.find((a) => a.actionType === AUDIT_ACTIONS.MARKETING_EXPENSE_RECORDED);
    expect(audit).toBeDefined();
    expect(audit.entityType).toBe("marketing_expenses");
    expect(audit.entityId).toBe(res.body.id);
  });

  it("TC-121 & E4: không chọn chi nhánh phân bổ → 422 BIZ-016; Bếp/Sale/Shipper mở màn hình → 403 AUTH-002 + AUTH_DENIED", async () => {
    const { app, state, loginAs } = await buildMarketingHarness();
    const accountant = await loginAs("ketoan@local");

    const missingAlloc = await request(app)
      .post("/api/marketing-expenses")
      .set("Cookie", accountant)
      .send({
        category: "ADS",
        expense_date: "2026-12-21",
        total_amount_vnd: 300000,
        funding_source: "EXTERNAL_OUT_OF_POCKET",
        allocations: [],
      });
    expect(missingAlloc.status).toBe(422);
    expect(missingAlloc.body.code).toBe("BIZ-016");

    const anonymous = await request(app).get("/api/marketing-expenses");
    expect(anonymous.status).toBe(401);
    expect(anonymous.body.code).toBe("AUTH-001");

    for (const username of ["bep.sg@local", "sale.sg@local", "shipper.sg@local"]) {
      const cookie = await loginAs(username);
      const getDenied = await request(app).get("/api/marketing-expenses").set("Cookie", cookie);
      expect(getDenied.status).toBe(403);
      expect(getDenied.body.code).toBe("AUTH-002");

      const postDenied = await request(app)
        .post("/api/marketing-expenses")
        .set("Cookie", cookie)
        .send({ category: "ADS", allocations: [] });
      expect(postDenied.status).toBe(403);
      expect(postDenied.body.code).toBe("AUTH-002");
    }

    const deniedAudits = state.audits.filter((a) => a.actionType === AUDIT_ACTIONS.AUTH_DENIED);
    expect(deniedAudits).toHaveLength(6);
    expect(deniedAudits.every((a) => a.entityType === "marketing_expenses")).toBe(true);
  });

  it("TC-122: nhập 300.000 đ, phân bổ SG 200.000 đ, BL 0 đ → 422 BIZ-016 kèm difference_vnd = 100.000 đ", async () => {
    const { app, state, loginAs } = await buildMarketingHarness();
    const accountant = await loginAs("ketoan@local");

    const res = await request(app)
      .post("/api/marketing-expenses")
      .set("Cookie", accountant)
      .send({
        category: "PACKAGING",
        expense_date: "2026-12-21",
        total_amount_vnd: 300000,
        funding_source: "EXTERNAL_OUT_OF_POCKET",
        allocations: [
          { branch_id: 1, allocated_amount_vnd: 200000 },
          { branch_id: 2, allocated_amount_vnd: 0 },
        ],
      });

    expect(res.status).toBe(422);
    expect(res.body.code).toBe("BIZ-016");
    expect(res.body.details[0]).toMatchObject({
      field: "allocations",
      issue: "ALLOCATION_SUM_MISMATCH",
      expected_vnd: 300000,
      allocated_vnd: 200000,
      difference_vnd: 100000,
    });
    expect(state.expenses).toHaveLength(0);
  });

  it("Kiểm hình thức & biên: thiếu hạng mục → 400 VAL-001; số tiền <= 0 → 422 VAL-003; ngày tương lai → 422 VAL-004; note 500/501 ký tự", async () => {
    const { app, loginAs } = await buildMarketingHarness();
    const accountant = await loginAs("ketoan@local");

    const missingCat = await request(app)
      .post("/api/marketing-expenses")
      .set("Cookie", accountant)
      .send({
        expense_date: "2026-12-21",
        total_amount_vnd: 300000,
        funding_source: "EXTERNAL_OUT_OF_POCKET",
        allocations: [{ branch_id: 1, allocated_amount_vnd: 300000 }],
      });
    expect(missingCat.status).toBe(400);
    expect(missingCat.body.code).toBe("VAL-001");

    const zeroAmount = await request(app)
      .post("/api/marketing-expenses")
      .set("Cookie", accountant)
      .send({
        category: "ADS",
        expense_date: "2026-12-21",
        total_amount_vnd: 0,
        funding_source: "EXTERNAL_OUT_OF_POCKET",
        allocations: [{ branch_id: 1, allocated_amount_vnd: 0 }],
      });
    expect(zeroAmount.status).toBe(422);
    expect(zeroAmount.body.code).toBe("VAL-003");

    const futureDate = await request(app)
      .post("/api/marketing-expenses")
      .set("Cookie", accountant)
      .send({
        category: "ADS",
        expense_date: "2099-01-01",
        total_amount_vnd: 100000,
        funding_source: "EXTERNAL_OUT_OF_POCKET",
        allocations: [{ branch_id: 1, allocated_amount_vnd: 100000 }],
      });
    expect(futureDate.status).toBe(422);
    expect(futureDate.body.code).toBe("VAL-004");

    const note500 = await request(app)
      .post("/api/marketing-expenses")
      .set("Cookie", accountant)
      .send({
        category: "ADS",
        expense_date: "2026-12-21",
        total_amount_vnd: 100000,
        funding_source: "EXTERNAL_OUT_OF_POCKET",
        note: "a".repeat(500),
        allocations: [{ branch_id: 1, allocated_amount_vnd: 100000 }],
      });
    expect(note500.status).toBe(201);

    const note501 = await request(app)
      .post("/api/marketing-expenses")
      .set("Cookie", accountant)
      .send({
        category: "ADS",
        expense_date: "2026-12-21",
        total_amount_vnd: 100000,
        funding_source: "EXTERNAL_OUT_OF_POCKET",
        note: "a".repeat(501),
        allocations: [{ branch_id: 1, allocated_amount_vnd: 100000 }],
      });
    expect(note501.status).toBe(400);
    expect(note501.body.code).toBe("VAL-001");
  });

  it("Chi nhánh phân bổ không tồn tại → ADMIN nhận 404 APP-002, ACCOUNTANT (SG) gửi BL/không tồn tại nhận 403 AUTH-002; quỹ không đủ → 409 BIZ-015", async () => {
    const { app, seedOpeningBalance, loginAs } = await buildMarketingHarness();
    seedOpeningBalance(1, "CASH", 100000);
    const admin = await loginAs("admin@local");
    const accountant = await loginAs("ketoan@local");

    const missingBranch = await request(app)
      .post("/api/marketing-expenses")
      .set("Cookie", admin)
      .send({
        category: "ADS",
        expense_date: "2026-12-21",
        total_amount_vnd: 100000,
        funding_source: "EXTERNAL_OUT_OF_POCKET",
        allocations: [{ branch_id: 999, allocated_amount_vnd: 100000 }],
      });
    expect(missingBranch.status).toBe(404);
    expect(missingBranch.body.code).toBe("APP-002");

    const accountantMissing = await request(app)
      .post("/api/marketing-expenses")
      .set("Cookie", accountant)
      .send({
        category: "ADS",
        expense_date: "2026-12-21",
        total_amount_vnd: 100000,
        funding_source: "EXTERNAL_OUT_OF_POCKET",
        allocations: [{ branch_id: 999, allocated_amount_vnd: 100000 }],
      });
    expect(accountantMissing.status).toBe(403);
    expect(accountantMissing.body.code).toBe("AUTH-002");

    const insufficient = await request(app)
      .post("/api/marketing-expenses")
      .set("Cookie", accountant)
      .send({
        category: "ADS",
        expense_date: "2026-12-21",
        total_amount_vnd: 300000,
        funding_source: "BRANCH_FUND",
        payment_channel: "CASH",
        allocations: [{ branch_id: 1, allocated_amount_vnd: 300000 }],
      });
    expect(insufficient.status).toBe(409);
    expect(insufficient.body.code).toBe("BIZ-015");
  });

  it("Gửi đúp song song 2 POST BRANCH_FUND (quỹ chỉ đủ 1 lần 300.000 đ) → 1×201 + 1×409 BIZ-015, quỹ không âm", async () => {
    const { app, state, seedOpeningBalance, loginAs } = await buildMarketingHarness();
    seedOpeningBalance(1, "CASH", 300000);
    const accountant = await loginAs("ketoan@local");

    const payload = {
      category: "ADS",
      expense_date: "2026-12-21",
      total_amount_vnd: 300000,
      funding_source: "BRANCH_FUND",
      payment_channel: "CASH",
      note: "Chiến dịch cuối năm",
      allocations: [{ branch_id: 1, allocated_amount_vnd: 300000 }],
    };

    const [r1, r2] = await Promise.all([
      request(app).post("/api/marketing-expenses").set("Cookie", accountant).send(payload),
      request(app).post("/api/marketing-expenses").set("Cookie", accountant).send(payload),
    ]);

    const statuses = [r1.status, r2.status].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 409]);
    const failed = r1.status === 409 ? r1 : r2;
    expect(failed.body.code).toBe("BIZ-015");

    const sgBalances = state.cashbookEntries
      .filter((c) => c.branch_id === 1)
      .reduce((acc, c) => acc + (c.direction === "IN" ? c.amount_vnd : -c.amount_vnd), 0);
    expect(sgBalances).toBe(0);
    expect(state.expenses).toHaveLength(1);
    expect(
      state.cashbookEntries.filter((c) => c.source_type === "MARKETING_EXPENSE"),
    ).toHaveLength(1);
  });

  it("ADMIN tạo khoản chi dùng chung 300.000 đ (SG 200.000 đ, BL 100.000 đ); ACCOUNTANT (SG) lọc ?branch_id=1 chỉ nhận 200.000 đ và không lộ 300.000 đ", async () => {
    const { app, seedOpeningBalance, loginAs } = await buildMarketingHarness();
    seedOpeningBalance(1, "BANK_TRANSFER", 500000);
    seedOpeningBalance(2, "BANK_TRANSFER", 500000);
    const admin = await loginAs("admin@local");
    const accountant = await loginAs("ketoan@local");

    const created = await request(app)
      .post("/api/marketing-expenses")
      .set("Cookie", admin)
      .send({
        category: "PHOTOGRAPHY",
        expense_date: "2026-12-20",
        total_amount_vnd: 300000,
        funding_source: "BRANCH_FUND",
        payment_channel: "BANK_TRANSFER",
        allocations: [
          { branch_id: 1, allocated_amount_vnd: 200000 },
          { branch_id: 2, allocated_amount_vnd: 100000 },
        ],
      });
    expect(created.status).toBe(201);

    const filtered = await request(app)
      .get("/api/marketing-expenses?branch_id=1&from=2026-12-01&to=2026-12-21")
      .set("Cookie", accountant);

    expect(filtered.status).toBe(200);
    expect(filtered.body.summary.total_amount_vnd).toBe(200000);
    expect(filtered.body.summary.by_branch).toEqual([
      { branch_id: 1, branch_code: "SG", allocated_vnd: 200000 },
    ]);
    expect(filtered.body.data).toHaveLength(1);
    expect(filtered.body.data[0].total_amount_vnd).toBe(200000);
    expect(filtered.body.data[0].allocations).toHaveLength(1);
    expect(filtered.body.data[0].allocations[0].branch_id).toBe(1);
  });
});
