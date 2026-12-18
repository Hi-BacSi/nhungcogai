import { describe, it, expect } from "vitest";
import request from "supertest";

import { createApp } from "../../src/api/app.js";
import { ROLES, SCOPE_TYPES } from "../../src/api/config/roles.js";
import { hashPassword } from "../../src/api/lib/password.js";
import { assertOwnerAccess } from "../../src/api/lib/scope.js";

const TEST_JWT_SECRET = "integration-rbac-test-secret-32-chars-ok";

/**
 * Ma trận đường dẫn kiểm thử 100% các ô "Không (trả 403)" trong docs/phan-quyen.md
 * (Mục 2.2 → 2.7), kèm endpoint thật GET /api/branches và kiểm IDOR theo chi nhánh/chủ sở hữu.
 */
const MATRIX_ENDPOINTS = [
  // UC-02 Sản phẩm & Combo
  { method: "get", path: "/api/test-rbac/products", allowed: [ROLES.ADMIN, ROLES.SALE_CSKH, ROLES.ACCOUNTANT] },
  { method: "get", path: "/api/test-rbac/products/options", allowed: [ROLES.ADMIN, ROLES.SALE_CSKH, ROLES.BRANCH_OPS, ROLES.ACCOUNTANT] },
  { method: "post", path: "/api/test-rbac/products", allowed: [ROLES.ADMIN] },
  { method: "patch", path: "/api/test-rbac/products/1", allowed: [ROLES.ADMIN] },
  { method: "patch", path: "/api/test-rbac/products/1/status", allowed: [ROLES.ADMIN] },
  { method: "post", path: "/api/test-rbac/products/1/combos", allowed: [ROLES.ADMIN] },
  { method: "patch", path: "/api/test-rbac/combos/1", allowed: [ROLES.ADMIN] },
  // UC-04 & UC-06 Mẻ nấu & Tồn kho
  { method: "get", path: "/api/test-rbac/batches", allowed: [ROLES.ADMIN, ROLES.BRANCH_OPS, ROLES.ACCOUNTANT] },
  { method: "post", path: "/api/test-rbac/batches", allowed: [ROLES.ADMIN, ROLES.BRANCH_OPS] },
  { method: "get", path: "/api/test-rbac/inventory/batches", allowed: [ROLES.ADMIN, ROLES.SALE_CSKH, ROLES.BRANCH_OPS, ROLES.ACCOUNTANT] },
  // UC-09 Đơn hàng
  { method: "get", path: "/api/test-rbac/customers", allowed: [ROLES.ADMIN, ROLES.SALE_CSKH] },
  { method: "get", path: "/api/test-rbac/orders", allowed: [ROLES.ADMIN, ROLES.SALE_CSKH, ROLES.BRANCH_OPS, ROLES.ACCOUNTANT] },
  { method: "get", path: "/api/test-rbac/orders/1", allowed: [ROLES.ADMIN, ROLES.SALE_CSKH, ROLES.BRANCH_OPS, ROLES.SHIPPER, ROLES.ACCOUNTANT], checkShipperOwner: true },
  { method: "post", path: "/api/test-rbac/orders", allowed: [ROLES.ADMIN, ROLES.SALE_CSKH] },
  { method: "post", path: "/api/test-rbac/orders/counter-sales", requireAll: [ROLES.SALE_CSKH, ROLES.BRANCH_OPS], allowedSingleCheck: [ROLES.ADMIN] },
  { method: "patch", path: "/api/test-rbac/orders/1", allowed: [ROLES.ADMIN, ROLES.SALE_CSKH] },
  { method: "post", path: "/api/test-rbac/orders/1/override-freeship", allowed: [ROLES.ADMIN] },
  { method: "post", path: "/api/test-rbac/orders/1/cancel-paid", allowed: [ROLES.ADMIN] },
  // UC-14 Giao hàng & UC-16 Thu tiền
  { method: "post", path: "/api/test-rbac/orders/1/claim-prep", allowed: [ROLES.ADMIN, ROLES.BRANCH_OPS] },
  { method: "post", path: "/api/test-rbac/orders/1/allocate-fefo", allowed: [ROLES.ADMIN, ROLES.BRANCH_OPS] },
  { method: "get", path: "/api/test-rbac/deliveries", allowed: [ROLES.ADMIN, ROLES.BRANCH_OPS, ROLES.SHIPPER, ROLES.ACCOUNTANT] },
  { method: "post", path: "/api/test-rbac/orders/1/start-delivery", allowed: [ROLES.ADMIN, ROLES.SHIPPER] },
  { method: "post", path: "/api/test-rbac/orders/1/fail-delivery", allowed: [ROLES.ADMIN, ROLES.SHIPPER] },
  { method: "post", path: "/api/test-rbac/orders/1/restock", allowed: [ROLES.ADMIN, ROLES.BRANCH_OPS] },
  { method: "post", path: "/api/test-rbac/orders/1/payments", allowed: [ROLES.ADMIN, ROLES.BRANCH_OPS, ROLES.SHIPPER] },
  // UC-32 Báo cáo lãi lỗ
  { method: "get", path: "/api/test-rbac/reports/pnl", allowed: [ROLES.ADMIN, ROLES.ACCOUNTANT] },
  { method: "get", path: "/api/test-rbac/reports/pnl/exports", allowed: [ROLES.ADMIN, ROLES.ACCOUNTANT] },
];

async function buildRbacApp() {
  const passwordHash = await hashPassword("MatKhauTest@123", 4);

  const users = new Map([
    [
      "1",
      {
        id: 1,
        username: "admin@local",
        full_name: "Admin",
        password_hash: passwordHash,
        is_active: true,
        failed_login_attempts: 0,
        locked_until_at: null,
        assignments: [{ role_code: ROLES.ADMIN, scope_type: SCOPE_TYPES.GLOBAL, branch_id: null }],
      },
    ],
    [
      "2",
      {
        id: 2,
        username: "sale@local",
        full_name: "Sale SG",
        password_hash: passwordHash,
        is_active: true,
        failed_login_attempts: 0,
        locked_until_at: null,
        assignments: [{ role_code: ROLES.SALE_CSKH, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 }],
      },
    ],
    [
      "3",
      {
        id: 3,
        username: "bep@local",
        full_name: "Bếp SG",
        password_hash: passwordHash,
        is_active: true,
        failed_login_attempts: 0,
        locked_until_at: null,
        assignments: [{ role_code: ROLES.BRANCH_OPS, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 }],
      },
    ],
    [
      "4",
      {
        id: 4,
        username: "shipper@local",
        full_name: "Shipper SG",
        password_hash: passwordHash,
        is_active: true,
        failed_login_attempts: 0,
        locked_until_at: null,
        assignments: [{ role_code: ROLES.SHIPPER, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 }],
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
        assignments: [{ role_code: ROLES.ACCOUNTANT, scope_type: SCOPE_TYPES.GLOBAL, branch_id: null }],
      },
    ],
  ]);

  const sessions = new Map();
  let nextSessionId = 1;
  const auditLogs = [];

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
    async incrementFailedLogin() {},
    async resetFailedLogin() {},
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
  };

  const branchRepository = {
    async listBranches({ allowedBranchIds = [], isGlobal = true }) {
      const all = [
        { id: 1, code: "SG", name: "Sài Gòn", status: "ACTIVE" },
        { id: 2, code: "BL", name: "Bảo Lộc", status: "NOT_OPENED" },
      ];
      const rows = isGlobal
        ? all
        : all.filter((b) => allowedBranchIds.includes(String(b.id)));
      return { rows, total: rows.length };
    },
  };

  const auditLogRepository = {
    async recordAuditLog(entry) {
      auditLogs.push(entry);
      return { id: auditLogs.length };
    },
  };

  // Đơn giả lập thuộc chi nhánh 1, gán cho shipper user_id = 99 (khác shipper id = 4)
  const sampleOrders = new Map([["1", { id: 1, branch_id: 1, assigned_shipper_user_id: 99 }]]);

  const app = createApp({
    appEnv: "test",
    jwtSecret: TEST_JWT_SECRET,
    passwordRounds: 4,
    authRepository,
    branchRepository,
    auditLogRepository,
    loginRateLimitOptions: { enabled: false },
    extraRoutes({ router, authn, authz }) {
      for (const spec of MATRIX_ENDPOINTS) {
        const subPath = spec.path.replace(/^\/api/, "");
        const guard = spec.requireAll
          ? authz.requireAllRoles(spec.requireAll, {
              branchIdResolver: () => 1,
              entityType: "orders",
            })
          : authz.requireRoles(spec.allowed, { entityType: "orders" });

        router[spec.method](subPath, authn, guard, async (req, res, next) => {
          try {
            if (spec.checkShipperOwner) {
              const order = sampleOrders.get(String(req.params.id ?? "1"));
              const isShipperOnly =
                req.user.assignments.length === 1 &&
                req.user.assignments[0].role_code === ROLES.SHIPPER;
              if (isShipperOnly) {
                assertOwnerAccess(req.user, order.assigned_shipper_user_id);
              }
            }
            res.status(200).json({ ok: true });
          } catch (err) {
            if (err?.code === "AUTH-002") {
              await auditLogRepository.recordAuditLog({
                actorUserId: req.user.id,
                actionType: "AUTH_DENIED",
                entityType: "orders",
                entityId: 1,
              });
            }
            next(err);
          }
        });
      }
    },
  });

  async function loginAs(username) {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ username, password: "MatKhauTest@123" });
    return (res.headers["set-cookie"] ?? []).map((c) => c.split(";")[0]).join("; ");
  }

  return { app, auditLogs, loginAs };
}

describe("RBAC Matrix & Phạm vi dữ liệu — bắt buộc trả 403 AUTH-002", () => {
  it("chặn mọi ô 'Không (trả 403)' của 5 chức vụ trong docs/phan-quyen.md và ghi audit_logs.AUTH_DENIED", async () => {
    const { app, auditLogs, loginAs } = await buildRbacApp();

    const cookiesByRole = {
      [ROLES.ADMIN]: await loginAs("admin@local"),
      [ROLES.SALE_CSKH]: await loginAs("sale@local"),
      [ROLES.BRANCH_OPS]: await loginAs("bep@local"),
      [ROLES.SHIPPER]: await loginAs("shipper@local"),
      [ROLES.ACCOUNTANT]: await loginAs("ketoan@local"),
    };

    for (const spec of MATRIX_ENDPOINTS) {
      const allowedSet = new Set(spec.allowed ?? spec.allowedSingleCheck ?? []);
      for (const roleCode of Object.values(ROLES)) {
        const res = await request(app)[spec.method](spec.path).set(
          "Cookie",
          cookiesByRole[roleCode],
        );

        if (allowedSet.has(roleCode)) {
          // Shipper bị chặn bởi IDOR đơn người khác (user_id 4 vs assigned 99)
          if (spec.checkShipperOwner && roleCode === ROLES.SHIPPER) {
            expect(res.status).toBe(403);
            expect(res.body.code).toBe("AUTH-002");
          } else {
            expect(res.status).toBe(200);
          }
        } else {
          expect(res.status).toBe(403);
          expect(res.body).toEqual({
            code: "AUTH-002",
            message: "Không đủ quyền theo chức vụ và phạm vi chi nhánh.",
            details: [],
          });
        }
      }
    }

    expect(auditLogs.length).toBeGreaterThan(0);
    expect(auditLogs.every((entry) => entry.actionType === "AUTH_DENIED")).toBe(true);
  });

  it("chặn đổi branch_id trên URL sang chi nhánh ngoài phạm vi bằng 403 AUTH-002", async () => {
    const { app, auditLogs, loginAs } = await buildRbacApp();
    const saleCookie = await loginAs("sale@local");

    const okSameBranch = await request(app)
      .get("/api/branches?branch_id=1")
      .set("Cookie", saleCookie);
    expect(okSameBranch.status).toBe(200);
    expect(okSameBranch.body.data).toHaveLength(1);

    const forbiddenOtherBranch = await request(app)
      .get("/api/branches?branch_id=2")
      .set("Cookie", saleCookie);
    expect(forbiddenOtherBranch.status).toBe(403);
    expect(forbiddenOtherBranch.body).toEqual({
      code: "AUTH-002",
      message: "Không đủ quyền theo chức vụ và phạm vi chi nhánh.",
      details: [],
    });
    expect(auditLogs[auditLogs.length - 1]).toMatchObject({
      actionType: "AUTH_DENIED",
      branchId: 2,
    });
  });

  it("chặn request không có cookie bằng 401 AUTH-001 trên mọi route bảo vệ", async () => {
    const { app } = await buildRbacApp();

    const resBranches = await request(app).get("/api/branches");
    expect(resBranches.status).toBe(401);
    expect(resBranches.body.code).toBe("AUTH-001");

    const resMatrix = await request(app).post("/api/test-rbac/orders");
    expect(resMatrix.status).toBe(401);
    expect(resMatrix.body.code).toBe("AUTH-001");
  });
});
