import { describe, expect, it } from "vitest";
import request from "supertest";

import { createApp } from "../../src/api/app.js";
import { AUDIT_ACTIONS, ROLES, SCOPE_TYPES } from "../../src/api/config/roles.js";
import { hashPassword } from "../../src/api/lib/password.js";
import { addDaysToYmd, formatLocalDateYmd } from "../../src/api/services/batch.service.js";

const TEST_JWT_SECRET = "test-key-inventory-".padEnd(36, "0");
const DAY_MS = 86400000;

function isoOffset(daysAgoOrAhead) {
  return new Date(Date.now() + daysAgoOrAhead * DAY_MS).toISOString();
}

/** 5 lô mẫu đúng số liệu seed (4 lô SG còn hàng + 1 lô SG đã bán hết). */
function makeSeedBatches() {
  const base = {
    branch_id: 1,
    branch_code: "SG",
    branch_name: "Sài Gòn",
    product_id: 1,
    product_name: "Sữa chua nếp cẩm",
    shelf_life_days: 9,
    expiring_soon_days: 2,
    funding_source: "BRANCH_FUND",
    purchase_note: null,
  };
  return [
    {
      ...base,
      id: 1,
      batch_code: "SG-20261206-01",
      cooked_date: "2026-12-06",
      expires_at: isoOffset(-3),
      initial_quantity: 64,
      remaining_quantity: 5,
      ingredient_cost_vnd: 250000,
      unit_actual_cost_vnd: 3906,
    },
    {
      ...base,
      id: 2,
      batch_code: "SG-20261210-01",
      cooked_date: "2026-12-10",
      expires_at: isoOffset(1),
      initial_quantity: 64,
      remaining_quantity: 10,
      ingredient_cost_vnd: 254000,
      unit_actual_cost_vnd: 3969,
    },
    {
      ...base,
      id: 3,
      batch_code: "SG-20261212-01",
      cooked_date: "2026-12-12",
      expires_at: isoOffset(3),
      initial_quantity: 50,
      remaining_quantity: 0,
      ingredient_cost_vnd: 200000,
      unit_actual_cost_vnd: 4000,
    },
    {
      ...base,
      id: 4,
      batch_code: "SG-20261217-01",
      cooked_date: "2026-12-17",
      expires_at: isoOffset(8),
      initial_quantity: 64,
      remaining_quantity: 50,
      ingredient_cost_vnd: 250000,
      unit_actual_cost_vnd: 3906,
    },
    {
      ...base,
      id: 5,
      batch_code: "SG-20261218-01",
      cooked_date: "2026-12-18",
      expires_at: isoOffset(9),
      initial_quantity: 64,
      remaining_quantity: 43,
      ingredient_cost_vnd: 260000,
      unit_actual_cost_vnd: 4063,
      funding_source: "EXTERNAL_OUT_OF_POCKET",
    },
  ];
}

async function buildInventoryHarness() {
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
          { role_code: ROLES.ADMIN, role_name: "Chủ shop", scope_type: SCOPE_TYPES.GLOBAL, branch_id: null },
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
          { role_code: ROLES.SALE_CSKH, role_name: "Sale SG", scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 },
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
          { role_code: ROLES.BRANCH_OPS, role_name: "Vận hành SG", scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 },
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
          { role_code: ROLES.SHIPPER, role_name: "Giao hàng SG", scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 },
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
          { role_code: ROLES.ACCOUNTANT, role_name: "Kế toán", scope_type: SCOPE_TYPES.GLOBAL, branch_id: null },
        ],
      },
    ],
  ]);

  const sessions = new Map();
  let nextSessionId = 1;
  let nextAuditId = 1;

  const state = {
    branches: [
      { id: 1, code: "SG", name: "Sài Gòn", status: "ACTIVE", deleted_at: null },
      { id: 2, code: "BL", name: "Bảo Lộc", status: "NOT_OPENED", deleted_at: null },
    ],
    batches: makeSeedBatches(),
    audits: [],
    repoCalls: 0,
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

  const branchRepository = {
    async listBranches() {
      return { rows: state.branches, total: state.branches.length };
    },
  };

  const auditLogRepository = {
    async recordAuditLog(entry) {
      state.audits.push({ id: nextAuditId++, ...entry });
    },
  };

  const productRepository = {
    async listProductOptions() {
      return [];
    },
  };

  /** Repo giả lập ngữ nghĩa SQL của `inventory.repository.js` (summary không lọc status). */
  const inventoryRepository = {
    async listInventoryBatches(params) {
      state.repoCalls += 1;
      const nowMs = Date.now();
      const todayYmd = formatLocalDateYmd(new Date(nowMs));
      const dayDiff = (iso) => {
        const ymd = formatLocalDateYmd(new Date(iso));
        return Math.round(
          (Date.parse(`${ymd}T00:00:00Z`) - Date.parse(`${todayYmd}T00:00:00Z`)) / DAY_MS,
        );
      };
      const classify = (row) => {
        if (Date.parse(row.expires_at) <= nowMs) return "DA_QUA_HAN";
        return dayDiff(row.expires_at) <= row.expiring_soon_days
          ? "SAP_HET_HAN"
          : "CON_HAN";
      };

      const baseRows = state.batches.filter((row) => {
        if (params.branchId != null) {
          if (row.branch_id !== Number(params.branchId)) return false;
        } else if (!params.isGlobal) {
          if (!(params.branchIds ?? []).includes(String(row.branch_id))) return false;
        }
        if (params.productId != null && row.product_id !== Number(params.productId)) {
          return false;
        }
        if (params.q && !row.batch_code.toLowerCase().includes(params.q.toLowerCase())) {
          return false;
        }
        const ms = Date.parse(row.expires_at);
        return (
          ms >= Date.parse(params.fromIso) && ms < Date.parse(params.toExclusiveIso)
        );
      });

      const summary = {
        available_quantity: 0,
        expiring_soon_quantity: 0,
        expired_quantity: 0,
      };
      for (const row of baseRows) {
        if (Date.parse(row.expires_at) > nowMs) {
          summary.available_quantity += row.remaining_quantity;
          if (dayDiff(row.expires_at) <= row.expiring_soon_days) {
            summary.expiring_soon_quantity += row.remaining_quantity;
          }
        } else {
          summary.expired_quantity += row.remaining_quantity;
        }
      }

      let listRows = baseRows;
      if (!params.includeEmpty) {
        listRows = listRows.filter((row) => row.remaining_quantity > 0);
      }
      if (Array.isArray(params.statuses) && params.statuses.length > 0) {
        const set = new Set(params.statuses);
        listRows = listRows.filter((row) => set.has(classify(row)));
      }
      const col = params.sortBy === "batch_code" ? "batch_code" : "expires_at";
      const dir = params.sortDir === "DESC" ? -1 : 1;
      listRows = [...listRows].sort((a, b) => {
        let cmp;
        if (col === "batch_code") {
          cmp = String(a.batch_code).localeCompare(String(b.batch_code));
        } else {
          cmp = Date.parse(a.expires_at) - Date.parse(b.expires_at);
        }
        return cmp !== 0 ? cmp * dir : a.id - b.id;
      });

      const total = listRows.length;
      const offset = (params.page - 1) * params.limit;
      return {
        data: listRows.slice(offset, offset + params.limit).map((row) => ({ ...row })),
        total,
        summary,
      };
    },
  };

  const app = createApp({
    authRepository,
    branchRepository,
    auditLogRepository,
    productRepository,
    inventoryRepository,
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

  return { app, state, loginAs };
}

describe("Checklist UC-06 · API Tồn kho Tủ lạnh FEFO (Integration)", () => {
  it("mặc định trả 4 lô còn hàng theo thứ tự FEFO, summary 103 / 10 / 5 hộp khớp số tính tay", async () => {
    const { app, loginAs, state } = await buildInventoryHarness();
    const bep = await loginAs("bep.sg@local");

    const res = await request(app).get("/api/inventory/batches").set("Cookie", bep);
    expect(res.status).toBe(200);
    expect(res.body.data.map((row) => row.batch_code)).toEqual([
      "SG-20261206-01",
      "SG-20261210-01",
      "SG-20261217-01",
      "SG-20261218-01",
    ]);
    expect(res.body.meta).toEqual({ page: 1, limit: 20, total: 4, total_pages: 1 });
    expect(res.body.summary).toEqual({
      available_quantity: 103,
      expiring_soon_quantity: 10,
      expired_quantity: 5,
    });

    const byStatus = Object.fromEntries(
      res.body.data.map((row) => [row.batch_code, row.expiry_status]),
    );
    expect(byStatus).toEqual({
      "SG-20261206-01": "DA_QUA_HAN",
      "SG-20261210-01": "SAP_HET_HAN",
      "SG-20261217-01": "CON_HAN",
      "SG-20261218-01": "CON_HAN",
    });

    // Giá trị tồn khả dụng theo giá vốn thực tế: 10×3.969 + 50×3.906 + 43×4.063 = 409.699 đ
    const availableValue = res.body.data
      .filter((row) => row.expiry_status !== "DA_QUA_HAN")
      .reduce((sum, row) => sum + row.remaining_quantity * row.unit_actual_cost_vnd, 0);
    expect(availableValue).toBe(409699);
    expect(state.repoCalls).toBe(1);
  });

  it("include_empty=true hiện đủ 5 lô FEFO (gồm SG-20261212-01 còn 0) mà summary vẫn 103 / 10 / 5", async () => {
    const { app, loginAs } = await buildInventoryHarness();
    const admin = await loginAs("admin@local");

    const res = await request(app)
      .get("/api/inventory/batches?include_empty=true")
      .set("Cookie", admin);
    expect(res.status).toBe(200);
    expect(res.body.data.map((row) => row.batch_code)).toEqual([
      "SG-20261206-01",
      "SG-20261210-01",
      "SG-20261212-01",
      "SG-20261217-01",
      "SG-20261218-01",
    ]);
    const zeroLot = res.body.data.find((row) => row.batch_code === "SG-20261212-01");
    expect(zeroLot.remaining_quantity).toBe(0);
    expect(zeroLot.expiry_status).toBe("CON_HAN");
    expect(res.body.meta.total).toBe(5);
    expect(res.body.summary).toEqual({
      available_quantity: 103,
      expiring_soon_quantity: 10,
      expired_quantity: 5,
    });
  });

  it("lọc chip ?status=SAP_HET_HAN chỉ đổi danh sách, summary giữ nguyên; lọc chi nhánh BL về 0 (TC-31)", async () => {
    const { app, loginAs } = await buildInventoryHarness();
    const admin = await loginAs("admin@local");
    const accountant = await loginAs("ketoan@local");

    const filtered = await request(app)
      .get("/api/inventory/batches?status=SAP_HET_HAN")
      .set("Cookie", admin);
    expect(filtered.status).toBe(200);
    expect(filtered.body.data.map((row) => row.batch_code)).toEqual(["SG-20261210-01"]);
    expect(filtered.body.meta.total).toBe(1);
    expect(filtered.body.summary).toEqual({
      available_quantity: 103,
      expiring_soon_quantity: 10,
      expired_quantity: 5,
    });

    const bl = await request(app)
      .get("/api/inventory/batches?branch_id=2")
      .set("Cookie", accountant);
    expect(bl.status).toBe(200);
    expect(bl.body.data).toEqual([]);
    expect(bl.body.meta).toEqual({ page: 1, limit: 20, total: 0, total_pages: 0 });
    expect(bl.body.summary).toEqual({
      available_quantity: 0,
      expiring_soon_quantity: 0,
      expired_quantity: 0,
    });

    // Lọc theo chi nhánh SG + q mã lô + khoảng ngày (≤366 ngày) + sắp xếp batch_code DESC
    const today = formatLocalDateYmd(new Date());
    const fromYmd = addDaysToYmd(today, -30);
    const toYmd = addDaysToYmd(today, 30);
    const sgQ = await request(app)
      .get(
        `/api/inventory/batches?branch_id=1&q=202612&from=${fromYmd}&to=${toYmd}&sort=-batch_code&limit=2&page=1`,
      )
      .set("Cookie", admin);
    expect(sgQ.status).toBe(200);
    expect(sgQ.body.data.map((row) => row.batch_code)).toEqual([
      "SG-20261218-01",
      "SG-20261217-01",
    ]);
    expect(sgQ.body.meta).toEqual({ page: 1, limit: 2, total: 4, total_pages: 2 });
  });

  it("TC-30: SALE_CSKH không nhận key giá vốn trong JSON kể cả khi truyền ?fields=ingredient_cost_vnd", async () => {
    const { app, loginAs } = await buildInventoryHarness();
    const sale = await loginAs("sale.sg@local");
    const admin = await loginAs("admin@local");
    const accountant = await loginAs("ketoan@local");
    const bep = await loginAs("bep.sg@local");

    const resSale = await request(app).get("/api/inventory/batches").set("Cookie", sale);
    expect(resSale.status).toBe(200);
    expect(resSale.body.data.length).toBe(4);
    expect(resSale.body.summary.available_quantity).toBe(103);
    for (const row of resSale.body.data) {
      expect(row).not.toHaveProperty("ingredient_cost_vnd");
      expect(row).not.toHaveProperty("unit_actual_cost_vnd");
    }

    const resSaleFields = await request(app)
      .get("/api/inventory/batches?fields=batch_code,unit_actual_cost_vnd,ingredient_cost_vnd")
      .set("Cookie", sale);
    expect(resSaleFields.status).toBe(200);
    for (const row of resSaleFields.body.data) {
      expect(Object.keys(row)).toEqual(["batch_code"]);
    }

    for (const cookie of [admin, accountant, bep]) {
      const res = await request(app)
        .get("/api/inventory/batches?limit=1")
        .set("Cookie", cookie);
      expect(res.status).toBe(200);
      expect(res.body.data[0]).toHaveProperty("ingredient_cost_vnd");
      expect(res.body.data[0]).toHaveProperty("unit_actual_cost_vnd");
    }
  });

  it("Hướng tiêu cực 1 — giá trị lạ ở query và tham số ngoài whitelist → 400 VAL-001", async () => {
    const { app, loginAs } = await buildInventoryHarness();
    const admin = await loginAs("admin@local");

    const badQueries = [
      "status=INVALID",
      "status=CON_HAN,LA",
      "include_empty=yes",
      "foo=bar",
      "branch_id=abc",
      "branch_id=0",
      "product_id=1.5",
      "page=0",
      "page=abc",
      "limit=0",
      "limit=101",
      "from=2026-02-30",
      "to=2026-13-01",
      "from=19-12-2026",
      "sort=unit_actual_cost_vnd",
      "sort=expires_at:sideways",
      "fields=batch_code,password_hash",
      `q=${"x".repeat(101)}`,
    ];

    for (const qs of badQueries) {
      const res = await request(app).get(`/api/inventory/batches?${qs}`).set("Cookie", admin);
      expect(res.status, `query: ${qs}`).toBe(400);
      expect(res.body.code, `query: ${qs}`).toBe("VAL-001");
    }
  });

  it("Hướng tiêu cực 2 — from > to hoặc khoảng vượt 366 ngày → 422 VAL-005", async () => {
    const { app, loginAs } = await buildInventoryHarness();
    const admin = await loginAs("admin@local");

    const reversed = await request(app)
      .get("/api/inventory/batches?from=2026-12-31&to=2026-12-01")
      .set("Cookie", admin);
    expect(reversed.status).toBe(422);
    expect(reversed.body.code).toBe("VAL-005");

    const tooLong = await request(app)
      .get("/api/inventory/batches?from=2024-01-01&to=2026-12-31")
      .set("Cookie", admin);
    expect(tooLong.status).toBe(422);
    expect(tooLong.body.code).toBe("VAL-005");
  });

  it("Hướng tiêu cực 3 — 401 khi chưa đăng nhập, 403 SHIPPER và chéo chi nhánh kèm audit AUTH_DENIED", async () => {
    const { app, loginAs, state } = await buildInventoryHarness();

    const anonymous = await request(app).get("/api/inventory/batches");
    expect(anonymous.status).toBe(401);
    expect(anonymous.body.code).toBe("AUTH-001");

    const shipper = await loginAs("shipper.sg@local");
    const resShipper = await request(app)
      .get("/api/inventory/batches")
      .set("Cookie", shipper);
    expect(resShipper.status).toBe(403);
    expect(resShipper.body.code).toBe("AUTH-002");

    const sale = await loginAs("sale.sg@local");
    const bep = await loginAs("bep.sg@local");
    for (const cookie of [sale, bep]) {
      const res = await request(app)
        .get("/api/inventory/batches?branch_id=2")
        .set("Cookie", cookie);
      expect(res.status).toBe(403);
      expect(res.body.code).toBe("AUTH-002");
    }

    const denied = state.audits.filter(
      (entry) => entry.actionType === AUDIT_ACTIONS.AUTH_DENIED,
    );
    expect(denied.length).toBeGreaterThanOrEqual(3);
    expect(
      denied.some(
        (entry) =>
          entry.entityType === "production_batches" && entry.branchId === 2,
      ),
    ).toBe(true);
    expect(state.batches).toHaveLength(5);
  });
});
