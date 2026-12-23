import { describe, expect, it } from "vitest";
import request from "supertest";

import { createApp } from "../../src/api/app.js";
import { AUDIT_ACTIONS, ROLES, SCOPE_TYPES } from "../../src/api/config/roles.js";
import { hashPassword } from "../../src/api/lib/password.js";

const TEST_JWT_SECRET = "test-key-reports-".padEnd(36, "0");

/** Số liệu seed tháng 12/2026 (Phương án B — Chủ dự án chốt). */
const DEC_ROWS = [
  {
    branch_id: 1,
    branch_code: "SG",
    branch_name: "Sài Gòn",
    branch_status: "ACTIVE",
    actual_revenue_vnd: 105000,
    payment_count: 2,
    cogs_vnd: 44693,
    allocation_count: 2,
  },
  {
    branch_id: 2,
    branch_code: "BL",
    branch_name: "Bảo Lộc",
    branch_status: "NOT_OPENED",
    actual_revenue_vnd: 0,
    payment_count: 0,
    cogs_vnd: 0,
    allocation_count: 0,
  },
];

const ZERO_ROWS = DEC_ROWS.map((row) => ({
  ...row,
  actual_revenue_vnd: 0,
  payment_count: 0,
  cogs_vnd: 0,
  allocation_count: 0,
}));

const NOV_ROWS = [
  { ...DEC_ROWS[0], actual_revenue_vnd: 45000, payment_count: 1, cogs_vnd: 0, allocation_count: 0 },
  DEC_ROWS[1],
];

async function buildReportsHarness() {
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
          { role_code: ROLES.ACCOUNTANT, role_name: "Kế toán", scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 },
        ],
      },
    ],
  ]);

  const sessions = new Map();
  let nextSessionId = 1;
  let nextAuditId = 1;

  const state = { audits: [], uncostedCount: 0, missingCoreOpexCount: 0, customRows: null };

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
      state.audits.push({ id: nextAuditId++, ...entry });
    },
  };

  const branchRepository = {
    async listBranches() {
      return {
        rows: [
          { id: 1, code: "SG", name: "Sài Gòn", address: "12 Nguyễn Trãi", status: "ACTIVE" },
          { id: 2, code: "BL", name: "Bảo Lộc", address: null, status: "NOT_OPENED" },
        ],
        total: 2,
      };
    },
  };

  const productRepository = {
    async listProductOptions() {
      return [];
    },
  };

  /** Repo giả lập ngữ nghĩa SQL của `report.repository.js` theo kỳ `from`/`to`. */
  const reportRepository = {
    async findBranchPnlRows({ fromTs, allowedBranchIds = null }) {
      let rows;
      if (state.customRows) rows = state.customRows;
      else if (fromTs.startsWith("2026-11")) rows = NOV_ROWS;
      else if (fromTs.startsWith("2024")) rows = ZERO_ROWS;
      else rows = DEC_ROWS;
      if (!Array.isArray(allowedBranchIds)) return rows;
      const allowed = allowedBranchIds.map(Number);
      return rows.filter((row) => allowed.includes(Number(row.branch_id)));
    },
    async countUncostedBatches({ allowedBranchIds = null } = {}) {
      if (!Array.isArray(allowedBranchIds)) return state.uncostedCount;
      return allowedBranchIds.map(Number).includes(1) ? state.uncostedCount : 0;
    },
    async countActiveBranchesMissingCoreOpex({ allowedBranchIds = null } = {}) {
      const count = state.missingCoreOpexCount ?? 0;
      if (!Array.isArray(allowedBranchIds)) return count;
      return allowedBranchIds.map(Number).includes(1) ? Math.min(count, 1) : 0;
    },
  };

  const app = createApp({
    authRepository,
    branchRepository,
    productRepository,
    auditLogRepository,
    reportRepository,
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

/** supertest cần parse nhị phân cho endpoint trả tệp. */
function binaryParser(res, callback) {
  res.setEncoding("binary");
  res.data = "";
  res.on("data", (chunk) => {
    res.data += chunk;
  });
  res.on("end", () => {
    callback(null, Buffer.from(res.data, "binary"));
  });
}

describe("Checklist UC-32 — API Báo cáo Lãi lỗ & Xuất CSV/PDF (Integration)", () => {
  it("ADMIN xem kỳ tháng 12: SG 105.000 / 44.693 / +60.307, BL 0 đ, total khớp, không cảnh báo khi đủ chi phí", async () => {
    const { app, loginAs } = await buildReportsHarness();
    const admin = await loginAs("admin@local");

    const res = await request(app)
      .get("/api/reports/pnl?from=2026-12-01&to=2026-12-19")
      .set("Cookie", admin);

    expect(res.status).toBe(200);
    expect(res.body.period).toEqual({ from: "2026-12-01", to: "2026-12-19" });
    expect(res.body.has_transactions).toBe(true);
    expect(res.body.branches.SG.actual_revenue_vnd).toBe(105000);
    expect(res.body.branches.SG.cogs_vnd).toBe(44693);
    expect(res.body.branches.SG.net_profit_vnd).toBe(60307);
    expect(res.body.branches.BL.net_profit_vnd).toBe(0);
    expect(res.body.branches.BL.branch_status).toBe("NOT_OPENED");
    expect(res.body.total.net_profit_vnd).toBe(60307);
    expect(res.body.warnings).toEqual([]);
  });

  it("ACCOUNTANT (SG) xem được đúng chi nhánh SG với total null; kỳ tháng 11 trả 45.000 đ; kỳ rỗng trả 0 đ + has_transactions false", async () => {
    const { app, loginAs } = await buildReportsHarness();
    const accountant = await loginAs("ketoan@local");

    const nov = await request(app)
      .get("/api/reports/pnl?from=2026-11-01&to=2026-11-30")
      .set("Cookie", accountant);
    expect(nov.status).toBe(200);
    expect(nov.body.branches.SG.actual_revenue_vnd).toBe(45000);
    expect(nov.body.branches.SG.net_profit_vnd).toBe(45000);
    expect(nov.body.branches.BL).toBeUndefined();
    expect(nov.body.total).toBeNull();

    const empty = await request(app)
      .get("/api/reports/pnl?from=2024-01-01&to=2024-01-31")
      .set("Cookie", accountant);
    expect(empty.status).toBe(200);
    expect(empty.body.has_transactions).toBe(false);
    expect(empty.body.total).toBeNull();
    expect(empty.body.branches.SG.net_profit_vnd).toBe(0);
  });

  it("Hướng tiêu cực 1: thiếu/sai format, ngày rác 2026-02-30, query thừa → 400 VAL-001", async () => {
    const { app, loginAs } = await buildReportsHarness();
    const admin = await loginAs("admin@local");

    const missingFormat = await request(app)
      .get("/api/reports/pnl/exports")
      .set("Cookie", admin);
    expect(missingFormat.status).toBe(400);
    expect(missingFormat.body.code).toBe("VAL-001");

    const badFormat = await request(app)
      .get("/api/reports/pnl/exports?format=xlsx")
      .set("Cookie", admin);
    expect(badFormat.status).toBe(400);
    expect(badFormat.body.code).toBe("VAL-001");

    const badDate = await request(app)
      .get("/api/reports/pnl?from=2026-02-30&to=2026-03-01")
      .set("Cookie", admin);
    expect(badDate.status).toBe(400);
    expect(badDate.body.code).toBe("VAL-001");

    const extraQuery = await request(app)
      .get("/api/reports/pnl?from=2026-12-01&to=2026-12-19&foo=bar")
      .set("Cookie", admin);
    expect(extraQuery.status).toBe(400);
    expect(extraQuery.body.code).toBe("VAL-001");
  });

  it("Hướng tiêu cực 2: from > to và khoảng > 366 ngày → 422 VAL-005", async () => {
    const { app, loginAs } = await buildReportsHarness();
    const admin = await loginAs("admin@local");

    const reversed = await request(app)
      .get("/api/reports/pnl?from=2026-12-20&to=2026-12-01")
      .set("Cookie", admin);
    expect(reversed.status).toBe(422);
    expect(reversed.body.code).toBe("VAL-005");

    const tooLong = await request(app)
      .get("/api/reports/pnl?from=2020-01-01&to=2026-12-19")
      .set("Cookie", admin);
    expect(tooLong.status).toBe(422);
    expect(tooLong.body.code).toBe("VAL-005");
  });

  it("Hướng tiêu cực 3: chặn phương thức ghi POST/PATCH (/api/reports/pnl) → 404 APP-002 (E5)", async () => {
    const { app, loginAs } = await buildReportsHarness();
    const admin = await loginAs("admin@local");

    const post = await request(app).post("/api/reports/pnl").set("Cookie", admin).send({});
    expect(post.status).toBe(404);
    expect(post.body.code).toBe("APP-002");

    const patch = await request(app).patch("/api/reports/pnl").set("Cookie", admin).send({});
    expect(patch.status).toBe(404);
    expect(patch.body.code).toBe("APP-002");
  });

  it("Hướng tiêu cực 4: chưa đăng nhập → 401 AUTH-001; Sale/Bếp/Shipper → 403 AUTH-002 + audit AUTH_DENIED", async () => {
    const { app, state, loginAs } = await buildReportsHarness();

    for (const path of ["/api/reports/pnl", "/api/reports/pnl/exports?format=csv"]) {
      const anonymous = await request(app).get(path);
      expect(anonymous.status).toBe(401);
      expect(anonymous.body.code).toBe("AUTH-001");
    }

    for (const username of ["sale.sg@local", "bep.sg@local", "shipper.sg@local"]) {
      const cookie = await loginAs(username);
      for (const path of ["/api/reports/pnl", "/api/reports/pnl/exports?format=csv"]) {
        const denied = await request(app).get(path).set("Cookie", cookie);
        expect(denied.status).toBe(403);
        expect(denied.body.code).toBe("AUTH-002");
      }
    }

    const deniedAudits = state.audits.filter((a) => a.actionType === AUDIT_ACTIONS.AUTH_DENIED);
    expect(deniedAudits.length).toBe(6);
    expect(deniedAudits.every((a) => a.entityType === "reports")).toBe(true);
  });

  it("Xuất CSV: Content-Type + Content-Disposition attachment + BOM UTF-8 + số 105000/60307 + audit REPORT_EXPORTED", async () => {
    const { app, state, loginAs } = await buildReportsHarness();
    const accountant = await loginAs("ketoan@local");

    const res = await request(app)
      .get("/api/reports/pnl/exports?from=2026-12-01&to=2026-12-19&format=csv")
      .set("Cookie", accountant)
      .buffer(true)
      .parse(binaryParser);

    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toContain("text/csv");
    expect(res.headers["content-disposition"]).toContain("attachment");
    expect(res.headers["content-disposition"]).toContain(".csv");

    const text = res.body.toString("utf8");
    expect(text.charCodeAt(0)).toBe(0xfeff);
    expect(text).toContain("105000");
    expect(text).toContain("44693");
    expect(text).toContain("60307");

    const exported = state.audits.filter((a) => a.actionType === AUDIT_ACTIONS.REPORT_EXPORTED);
    expect(exported).toHaveLength(1);
    expect(exported[0].branchId).toBeNull();
    expect(exported[0].entityType).toBe("reports");
    expect(exported[0].entityId).toBeNull();
    expect(exported[0].afterValue).toEqual({
      format: "csv",
      from: "2026-12-01",
      to: "2026-12-19",
    });
  });

  it("Xuất PDF: Content-Type application/pdf + attachment + magic %PDF- + audit REPORT_EXPORTED", async () => {
    const { app, state, loginAs } = await buildReportsHarness();
    const admin = await loginAs("admin@local");

    const res = await request(app)
      .get("/api/reports/pnl/exports?from=2026-12-01&to=2026-12-19&format=pdf")
      .set("Cookie", admin)
      .buffer(true)
      .parse(binaryParser);

    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toContain("application/pdf");
    expect(res.headers["content-disposition"]).toContain("attachment");
    expect(res.headers["content-disposition"]).toContain(".pdf");
    expect(res.body.subarray(0, 5).toString()).toBe("%PDF-");

    const exported = state.audits.filter((a) => a.actionType === AUDIT_ACTIONS.REPORT_EXPORTED);
    expect(exported).toHaveLength(1);
    expect(exported[0].afterValue.format).toBe("pdf");
  });

  it("TC-129 (đóng TD-002): API trả đủ 4 khoản chi phí SG/BL/Tổng, CSV & PDF phản ánh số thực, không cảnh báo E4 khi đủ chi phí", async () => {
    // Đáp án tính tay chốt trước:
    // SG: 1.000.000 − (350.000 + 45.000 + 120.000 + 200.000) = 285.000 đ
    // BL:   400.000 − (150.000 +   9.000 +  50.000 + 100.000) =  91.000 đ
    // Tổng: 1.400.000 − (500.000 + 54.000 + 170.000 + 300.000) = 376.000 đ
    const { app, state, loginAs } = await buildReportsHarness();
    state.customRows = [
      {
        branch_id: 1,
        branch_code: "SG",
        branch_name: "Sài Gòn",
        branch_status: "ACTIVE",
        actual_revenue_vnd: 1000000,
        payment_count: 3,
        cogs_vnd: 350000,
        allocation_count: 2,
        wastage_cost_vnd: 45000,
        loss_count: 1,
        operating_cost_vnd: 120000,
        operating_expense_count: 2,
        marketing_cost_vnd: 200000,
        marketing_allocation_count: 1,
      },
      {
        branch_id: 2,
        branch_code: "BL",
        branch_name: "Bảo Lộc",
        branch_status: "ACTIVE",
        actual_revenue_vnd: 400000,
        payment_count: 1,
        cogs_vnd: 150000,
        allocation_count: 1,
        wastage_cost_vnd: 9000,
        loss_count: 1,
        operating_cost_vnd: 50000,
        operating_expense_count: 1,
        marketing_cost_vnd: 100000,
        marketing_allocation_count: 1,
      },
    ];
    state.uncostedCount = 0;
    state.missingCoreOpexCount = 0;
    const accountant = await loginAs("ketoan@local");

    const res = await request(app)
      .get("/api/reports/pnl?from=2026-12-01&to=2026-12-31")
      .set("Cookie", accountant);
    expect(res.status).toBe(200);
    expect(res.body.branches.SG).toMatchObject({
      actual_revenue_vnd: 1000000,
      cogs_vnd: 350000,
      wastage_cost_vnd: 45000,
      operating_cost_vnd: 120000,
      marketing_cost_vnd: 200000,
      net_profit_vnd: 285000,
    });
    expect(res.body.branches.BL).toBeUndefined();
    expect(res.body.total).toBeNull();
    expect(res.body.warnings).toEqual([]);

    const csv = await request(app)
      .get("/api/reports/pnl/exports?from=2026-12-01&to=2026-12-31&format=csv")
      .set("Cookie", accountant)
      .buffer(true)
      .parse(binaryParser);
    expect(csv.status).toBe(200);
    const text = csv.body.toString("utf8");
    expect(text).toContain("45000");
    expect(text).toContain("200000");
    expect(text).toContain("285000");
    expect(text).not.toContain("376000");
    expect(text).not.toContain("Bảo Lộc");
    expect(text).not.toContain("Tổng hợp");

    // Khi thiếu chi phí xăng/điện hoặc mẻ nấu → bật cảnh báo E4
    state.missingCoreOpexCount = 1;
    const withWarn = await request(app)
      .get("/api/reports/pnl?from=2026-12-01&to=2026-12-31")
      .set("Cookie", accountant);
    expect(withWarn.status).toBe(200);
    expect(withWarn.body.warnings).toHaveLength(1);
    expect(withWarn.body.warnings[0].code).toBe("E4");
  });
});