import { describe, expect, it } from "vitest";
import request from "supertest";

import { createApp } from "../../src/api/app.js";
import { AUDIT_ACTIONS, ROLES, SCOPE_TYPES } from "../../src/api/config/roles.js";
import { hashPassword } from "../../src/api/lib/password.js";

const TEST_JWT_SECRET = "test-key-losses-".padEnd(36, "0");

async function buildLossesHarness() {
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
        full_name: "Bếp SG",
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
        full_name: "Shipper SG",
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
  let nextId = 500;

  const state = {
    branches: [
      { id: 1, code: "SG", name: "Sài Gòn", status: "ACTIVE", deleted_at: null },
      { id: 2, code: "BL", name: "Bảo Lộc", status: "NOT_OPENED", deleted_at: null },
    ],
    products: [
      {
        id: 1,
        name: "Sữa chua nếp cẩm",
        shelf_life_days: 9,
        expiring_soon_days: 2,
        unit_sale_price_vnd: 9000,
        unit_ref_cost_vnd: 4500,
        status: "ACTIVE",
        is_loyalty_eligible: true,
      },
    ],
    batches: [
      {
        id: 10,
        branch_id: 1,
        product_id: 1,
        batch_code: "SG-20261211-01",
        cooked_date: "2026-12-11",
        expires_at: "2026-12-20T23:59:59+07:00",
        initial_quantity: 64,
        remaining_quantity: 10,
        ingredient_cost_vnd: 288000,
        unit_actual_cost_vnd: 4500,
        funding_source: "BRANCH_FUND",
        purchase_note: null,
        deleted_at: null,
      },
      {
        id: 11,
        branch_id: 1,
        product_id: 1,
        batch_code: "SG-20261212-01",
        cooked_date: "2026-12-12",
        expires_at: "2026-12-21T23:59:59+07:00",
        initial_quantity: 64,
        remaining_quantity: 0,
        ingredient_cost_vnd: 288000,
        unit_actual_cost_vnd: 4500,
        funding_source: "BRANCH_FUND",
        purchase_note: null,
        deleted_at: null,
      },
      {
        id: 12,
        branch_id: 2,
        product_id: 1,
        batch_code: "BL-20261212-01",
        cooked_date: "2026-12-12",
        expires_at: "2026-12-21T23:59:59+07:00",
        initial_quantity: 64,
        remaining_quantity: 20,
        ingredient_cost_vnd: 288000,
        unit_actual_cost_vnd: 4500,
        funding_source: "BRANCH_FUND",
        purchase_note: null,
        deleted_at: null,
      },
    ],
    losses: [],
    audits: [],
  };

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

  const auditLogRepository = {
    async recordAuditLog(entry) {
      state.audits.push({ id: nextId++, ...entry });
    },
  };

  let txQueue = Promise.resolve();
  const lossRepository = {
    async withTransaction(fn) {
      const run = txQueue.then(() => fn({ tx: true }));
      txQueue = run.catch(() => {});
      return run;
    },
    async listLosses({ isGlobal, branchIds, branchId, reasonCode, q, fromIso, toExclusiveIso, page = 1, limit = 20 }) {
      let rows = state.losses.filter(
        (item) => item.recorded_at >= fromIso && item.recorded_at < toExclusiveIso,
      );
      if (branchId != null) rows = rows.filter((item) => item.branch_id === Number(branchId));
      else if (!isGlobal) {
        const allowed = (branchIds ?? []).map(Number);
        rows = rows.filter((item) => allowed.includes(item.branch_id));
      }
      if (reasonCode) rows = rows.filter((item) => item.reason_code === reasonCode);
      if (q) rows = rows.filter((item) => item.batch_code.toLowerCase().includes(q.toLowerCase()));
      const total = rows.length;
      const total_quantity = rows.reduce((acc, r) => acc + r.quantity, 0);
      const total_loss_value_vnd = rows.reduce((acc, r) => acc + r.total_loss_value_vnd, 0);
      const start = (page - 1) * limit;
      return {
        data: rows.slice(start, start + limit),
        total,
        summary: { total_quantity, total_loss_value_vnd },
      };
    },
    async findLossById(id) {
      return state.losses.find((item) => String(item.id) === String(id)) ?? null;
    },
    async sumLossGroupQuantity(originalId) {
      return state.losses
        .filter((item) => String(item.id) === String(originalId) || String(item.adjustment_of_loss_id) === String(originalId))
        .reduce((acc, item) => acc + item.quantity, 0);
    },
    async findBatchForUpdate(batchId) {
      return state.batches.find((b) => String(b.id) === String(batchId)) ?? null;
    },
    async updateBatchRemaining(batchId, newRemaining) {
      const batch = state.batches.find((b) => String(b.id) === String(batchId));
      if (batch) batch.remaining_quantity = newRemaining;
      return batch ?? null;
    },
    async insertLoss(row) {
      const batch = state.batches.find((b) => String(b.id) === String(row.productionBatchId));
      const created = {
        id: nextId++,
        branch_id: row.branchId,
        branch_code: state.branches.find((b) => b.id === row.branchId)?.code ?? "",
        branch_name: state.branches.find((b) => b.id === row.branchId)?.name ?? "",
        production_batch_id: row.productionBatchId,
        batch_code: batch?.batch_code ?? "",
        product_id: row.productId,
        product_name: "Sữa chua nếp cẩm",
        recorded_by_user_id: row.recordedByUserId,
        recorded_by_name: users.get(String(row.recordedByUserId))?.full_name ?? "",
        adjustment_of_loss_id: row.adjustmentOfLossId ?? null,
        quantity: row.quantity,
        reason_code: row.reasonCode,
        unit_actual_cost_vnd: row.unitActualCostVnd,
        total_loss_value_vnd: row.quantity * row.unitActualCostVnd,
        note: row.note ?? null,
        recorded_at: new Date().toISOString(),
      };
      state.losses.unshift(created);
      return created;
    },
  };

  const branchRepository = {
    async listBranches() {
      return { rows: state.branches, total: state.branches.length };
    },
  };

  const app = createApp({
    authRepository,
    branchRepository,
    auditLogRepository,
    lossRepository,
    jwtSecret: TEST_JWT_SECRET,
    passwordRounds: 4,
    loginRateLimitOptions: { enabled: false },
    customerSearchRateLimitOptions: { enabled: false },
  });

  async function loginAs(username) {
    const res = await request(app).post("/api/auth/login").send({
      username,
      password: "MatKhauTest@123",
    });
    expect(res.status).toBe(200);
    return res.headers["set-cookie"];
  }

  return { app, loginAs, state };
}

const VALID_BODY = {
  production_batch_id: 10,
  quantity: 2,
  reason_code: "INTERNAL_CONSUMPTION",
  note: "Người nhà lấy ăn",
};

describe("UC-07 /api/inventory/losses — integration", () => {
  it("TC-32: BRANCH_OPS SG xuất 2 hộp lô giá vốn 4.500đ → tồn giảm 2, thiệt hại 9.000đ, ghi audit_logs", async () => {
    const { app, loginAs, state } = await buildLossesHarness();
    const bep = await loginAs("bep.sg@local");

    const res = await request(app).post("/api/inventory/losses").set("Cookie", bep).send(VALID_BODY);
    expect(res.status).toBe(201);
    expect(res.body.quantity).toBe(2);
    expect(res.body.remaining_quantity_after).toBe(8);
    expect(res.body.total_loss_value_vnd).toBe(9000);
    expect(state.batches.find((b) => b.id === 10).remaining_quantity).toBe(8);
    expect(state.losses).toHaveLength(1);

    const audit = state.audits.find((a) => a.actionType === AUDIT_ACTIONS.INVENTORY_LOSS_RECORDED);
    expect(audit).toBeTruthy();
    expect(audit.actorUserId).toBe(3);
    expect(audit.branchId).toBe(1);
    expect(audit.afterValue.quantity).toBe(2);

    const list = await request(app)
      .get("/api/inventory/losses?from=2026-01-01&to=2026-12-31")
      .set("Cookie", bep);
    expect(list.status).toBe(200);
    expect(list.body.data).toHaveLength(1);
    expect(list.body.summary.total_loss_value_vnd).toBe(9000);
  });

  it("TC-33 / E2 / E3: vượt tồn lô hoặc chọn lô hết hàng → 409 BIZ-014 kèm số hộp tối đa, tồn giữ nguyên", async () => {
    const { app, loginAs, state } = await buildLossesHarness();
    const bep = await loginAs("bep.sg@local");

    const over = await request(app)
      .post("/api/inventory/losses")
      .set("Cookie", bep)
      .send({ ...VALID_BODY, quantity: 15 });
    expect(over.status).toBe(409);
    expect(over.body.code).toBe("BIZ-014");
    expect(over.body.details[0].max_available_quantity).toBe(10);
    expect(state.batches.find((b) => b.id === 10).remaining_quantity).toBe(10);

    const empty = await request(app)
      .post("/api/inventory/losses")
      .set("Cookie", bep)
      .send({ ...VALID_BODY, production_batch_id: 11, quantity: 1 });
    expect(empty.status).toBe(409);
    expect(empty.body.code).toBe("BIZ-014");
    expect(state.batches.find((b) => b.id === 11).remaining_quantity).toBe(0);
  });

  it("TC-34 / E6: ACCOUNTANT, SALE_CSKH, SHIPPER cố ghi → 403 AUTH-002; BRANCH_OPS khác chi nhánh → 403 AUTH-002", async () => {
    const { app, loginAs, state } = await buildLossesHarness();
    const accountant = await loginAs("ketoan@local");
    const sale = await loginAs("sale.sg@local");
    const shipper = await loginAs("shipper.sg@local");
    const bep = await loginAs("bep.sg@local");

    for (const cookie of [accountant, sale, shipper]) {
      const res = await request(app).post("/api/inventory/losses").set("Cookie", cookie).send(VALID_BODY);
      expect(res.status).toBe(403);
      expect(res.body.code).toBe("AUTH-002");
    }
    // Kế toán vẫn xem được GET (đọc đối soát) còn Sale/Shipper bị chặn GET
    expect((await request(app).get("/api/inventory/losses").set("Cookie", accountant)).status).toBe(200);
    expect((await request(app).get("/api/inventory/losses").set("Cookie", sale)).status).toBe(403);
    expect((await request(app).get("/api/inventory/losses").set("Cookie", shipper)).status).toBe(403);

    // BRANCH_OPS SG cố ghi hao hụt lô Bảo Lộc (id 12) -> 403 AUTH-002
    const cross = await request(app)
      .post("/api/inventory/losses")
      .set("Cookie", bep)
      .send({ ...VALID_BODY, production_batch_id: 12 });
    expect(cross.status).toBe(403);
    expect(cross.body.code).toBe("AUTH-002");
    expect(state.losses).toHaveLength(0);

    // BRANCH_OPS SG cố GET chi nhánh Bảo Lộc -> 403 AUTH-002 và ghi AUTH_DENIED
    const crossGet = await request(app)
      .get("/api/inventory/losses?branch_id=2")
      .set("Cookie", bep);
    expect(crossGet.status).toBe(403);
    expect(crossGet.body.code).toBe("AUTH-002");

    const deniedLogs = state.audits.filter(
      (entry) => entry.actionType === AUDIT_ACTIONS.AUTH_DENIED,
    );
    expect(
      deniedLogs.some(
        (entry) => entry.entityType === "inventory_losses" && entry.branchId === 2,
      ),
    ).toBe(true);
  });

  it("TC-35 / E4: thiếu reason_code hoặc quantity <= 0 → 400 VAL-001 / 422 VAL-003", async () => {
    const { app, loginAs, state } = await buildLossesHarness();
    const bep = await loginAs("bep.sg@local");

    const missingReason = await request(app)
      .post("/api/inventory/losses")
      .set("Cookie", bep)
      .send({ production_batch_id: 10, quantity: 2 });
    expect(missingReason.status).toBe(400);
    expect(missingReason.body.code).toBe("VAL-001");

    const badQty = await request(app)
      .post("/api/inventory/losses")
      .set("Cookie", bep)
      .send({ ...VALID_BODY, quantity: 0 });
    expect(badQty.status).toBe(422);
    expect(badQty.body.code).toBe("VAL-003");
    expect(state.batches.find((b) => b.id === 10).remaining_quantity).toBe(10);
  });

  it("E5: điều chỉnh bản ghi gốc (chặn thiếu note BIZ-010, chặn điều chỉnh dòng điều chỉnh, chặn hoàn lố vượt gốc)", async () => {
    const { app, loginAs, state } = await buildLossesHarness();
    const bep = await loginAs("bep.sg@local");

    const created = await request(app).post("/api/inventory/losses").set("Cookie", bep).send(VALID_BODY);
    expect(created.status).toBe(201);
    const originalId = created.body.id;
    expect(state.batches.find((b) => b.id === 10).remaining_quantity).toBe(8);

    // Thiếu note -> 422 BIZ-010
    const noNote = await request(app)
      .post(`/api/inventory/losses/${originalId}/adjustments`)
      .set("Cookie", bep)
      .send({ quantity: -1, reason_code: "INTERNAL_CONSUMPTION", note: "  " });
    expect(noNote.status).toBe(422);
    expect(noNote.body.code).toBe("BIZ-010");

    // Hoàn lố quá tổng hao hụt gốc (-3 khi tổng gốc 2) -> 409 BIZ-014
    const overRefund = await request(app)
      .post(`/api/inventory/losses/${originalId}/adjustments`)
      .set("Cookie", bep)
      .send({ quantity: -3, reason_code: "INTERNAL_CONSUMPTION", note: "Hoàn lố" });
    expect(overRefund.status).toBe(409);
    expect(overRefund.body.code).toBe("BIZ-014");

    // Hợp lệ điều chỉnh -1 -> tạo dòng mới tham chiếu gốc, tồn cộng lại 9
    const adjusted = await request(app)
      .post(`/api/inventory/losses/${originalId}/adjustments`)
      .set("Cookie", bep)
      .send({ quantity: -1, reason_code: "INTERNAL_CONSUMPTION", note: "Ghi nhầm, hoàn 1 hộp" });
    expect(adjusted.status).toBe(201);
    expect(adjusted.body.adjustment_of_loss_id).toBe(originalId);
    expect(state.batches.find((b) => b.id === 10).remaining_quantity).toBe(9);

    // Không cho điều chỉnh lên bản ghi điều chỉnh
    const adjustOfAdjust = await request(app)
      .post(`/api/inventory/losses/${adjusted.body.id}/adjustments`)
      .set("Cookie", bep)
      .send({ quantity: -1, reason_code: "INTERNAL_CONSUMPTION", note: "Điều chỉnh dòng điều chỉnh" });
    expect(adjustOfAdjust.status).toBe(409);
    expect(adjustOfAdjust.body.code).toBe("BIZ-014");

    const auditAdjusted = state.audits.find((a) => a.actionType === AUDIT_ACTIONS.INVENTORY_LOSS_ADJUSTED);
    expect(auditAdjusted).toBeTruthy();
  });

  it("Hướng tiêu cực chung: 401 AUTH-001 khi chưa đăng nhập và 404 APP-002 khi lô/bản ghi không tồn tại", async () => {
    const { app, loginAs } = await buildLossesHarness();
    expect((await request(app).get("/api/inventory/losses")).status).toBe(401);
    expect((await request(app).post("/api/inventory/losses").send(VALID_BODY)).status).toBe(401);

    const bep = await loginAs("bep.sg@local");
    const notFoundBatch = await request(app)
      .post("/api/inventory/losses")
      .set("Cookie", bep)
      .send({ ...VALID_BODY, production_batch_id: 999 });
    expect(notFoundBatch.status).toBe(404);
    expect(notFoundBatch.body.code).toBe("APP-002");

    const notFoundLoss = await request(app)
      .post("/api/inventory/losses/999/adjustments")
      .set("Cookie", bep)
      .send({ quantity: -1, reason_code: "INTERNAL_CONSUMPTION", note: "Không tồn tại" });
    expect(notFoundLoss.status).toBe(404);
    expect(notFoundLoss.body.code).toBe("APP-002");
  });

  it("Biên chuỗi 500/501 ký tự và điều chỉnh note toàn dấu cách > 500 ký tự", async () => {
    const { app, loginAs } = await buildLossesHarness();
    const bep = await loginAs("bep.sg@local");

    const ok500 = await request(app)
      .post("/api/inventory/losses")
      .set("Cookie", bep)
      .send({ ...VALID_BODY, note: "a".repeat(500) });
    expect(ok500.status).toBe(201);

    const over501 = await request(app)
      .post("/api/inventory/losses")
      .set("Cookie", bep)
      .send({ ...VALID_BODY, note: "a".repeat(501) });
    expect(over501.status).toBe(400);
    expect(over501.body.code).toBe("VAL-001");

    const spaces501 = await request(app)
      .post(`/api/inventory/losses/${ok500.body.id}/adjustments`)
      .set("Cookie", bep)
      .send({ quantity: -1, reason_code: "INTERNAL_CONSUMPTION", note: " ".repeat(501) });
    expect(spaces501.status).toBe(422);
    expect(spaces501.body.code).toBe("BIZ-010");

    const adjOver501 = await request(app)
      .post(`/api/inventory/losses/${ok500.body.id}/adjustments`)
      .set("Cookie", bep)
      .send({ quantity: -1, reason_code: "INTERNAL_CONSUMPTION", note: "a".repeat(501) });
    expect(adjOver501.status).toBe(400);
    expect(adjOver501.body.code).toBe("VAL-001");
  });

  it("Gửi đúp 2 POST /api/inventory/losses song song: chỉ 1 thành công, 1 nhận 409 BIZ-014 và tồn lô không âm", async () => {
    const { app, loginAs, state } = await buildLossesHarness();
    const bep = await loginAs("bep.sg@local");
    // Lô id 10 còn 10 hộp -> đặt còn 3 hộp để mô phỏng tranh chấp 2 request xuất 2 hộp
    state.batches.find((b) => b.id === 10).remaining_quantity = 3;

    const [r1, r2] = await Promise.all([
      request(app).post("/api/inventory/losses").set("Cookie", bep).send({ ...VALID_BODY, quantity: 2 }),
      request(app).post("/api/inventory/losses").set("Cookie", bep).send({ ...VALID_BODY, quantity: 2 }),
    ]);
    const statuses = [r1.status, r2.status].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 409]);
    const failed = r1.status === 409 ? r1 : r2;
    expect(failed.body.code).toBe("BIZ-014");
    expect(failed.body.details[0].max_available_quantity).toBe(1);
    expect(state.batches.find((b) => b.id === 10).remaining_quantity).toBe(1);
  });
});
