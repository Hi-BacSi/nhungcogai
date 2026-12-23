import { describe, it, expect, vi } from "vitest";

import { AUDIT_ACTIONS, ROLES, SCOPE_TYPES } from "../../src/api/config/roles.js";
import { createUserService } from "../../src/api/services/user.service.js";

function makeAdmin(overrides = {}) {
  return {
    id: 1,
    username: "admin@nhungcogai.local",
    full_name: "Nguyễn Minh Anh",
    assignments: [
      {
        role_code: ROLES.ADMIN,
        scope_type: SCOPE_TYPES.GLOBAL,
        branch_id: null,
      },
    ],
    ...overrides,
  };
}

function makeRoles() {
  return [
    { id: 1, code: ROLES.ADMIN, name: "Chủ shop (Admin)", is_single_branch_required: false, is_global_scope_required: true },
    { id: 2, code: ROLES.SALE_CSKH, name: "Sale & CSKH", is_single_branch_required: false, is_global_scope_required: false },
    { id: 3, code: ROLES.BRANCH_OPS, name: "Vận hành chi nhánh (Bếp & Kho)", is_single_branch_required: true, is_global_scope_required: false },
    { id: 4, code: ROLES.SHIPPER, name: "Giao hàng (Shipper nội bộ)", is_single_branch_required: false, is_global_scope_required: false },
    { id: 5, code: ROLES.ACCOUNTANT, name: "Kế toán", is_single_branch_required: false, is_global_scope_required: true },
  ];
}

function makeAssignments(roleCode) {
  if (roleCode === ROLES.ADMIN || roleCode === ROLES.ACCOUNTANT) {
    return [{ role_code: roleCode, role_name: roleCode, scope_type: SCOPE_TYPES.GLOBAL, branch_id: null }];
  }
  return [{ role_code: roleCode, role_name: roleCode, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1, branch_code: "SG", branch_name: "Sài Gòn" }];
}

function buildHarness(seedUsers = []) {
  const users = new Map();
  const assignmentsByUser = new Map();
  const auditLogs = [];
  const revokedUsers = [];

  function seedUser(u) {
    users.set(String(u.id), {
      id: u.id,
      username: u.username,
      full_name: u.full_name,
      phone: u.phone ?? null,
      is_active: u.is_active ?? true,
      locked_until_at: null,
      active_sessions_count: u.active_sessions_count ?? 0,
      created_at: "2026-12-23T00:00:00.000Z",
      updated_at: "2026-12-23T00:00:00.000Z",
    });
    assignmentsByUser.set(String(u.id), u.assignments ?? makeAssignments(ROLES.SALE_CSKH));
  }

  seedUser({
    id: 1,
    username: "admin@nhungcogai.local",
    full_name: "Nguyễn Minh Anh",
    phone: "0901000001",
    assignments: makeAssignments(ROLES.ADMIN),
  });
  for (const u of seedUsers) seedUser(u);

  let nextId = 100;
  const userRepository = {
    withTransaction: vi.fn(async (fn) => fn({ tx: true })),
    listRoles: vi.fn(async () => makeRoles()),
    findBranchesByIds: vi.fn(async (ids) =>
      ids.filter((id) => id === 1 || id === 2).map((id) => ({ id, code: id === 1 ? "SG" : "BL", name: id === 1 ? "Sài Gòn" : "Bảo Lộc" })),
    ),
    findUserById: vi.fn(async (id) => {
      const u = users.get(String(id));
      if (!u) return null;
      return { ...u, assignments: assignmentsByUser.get(String(id)) ?? [] };
    }),
    findUserConflict: vi.fn(async ({ username, phone, excludeUserId }) => {
      for (const u of users.values()) {
        if (excludeUserId != null && String(u.id) === String(excludeUserId)) continue;
        if (u.username.toLowerCase() === String(username).toLowerCase()) return u;
        if (phone && u.phone === phone) return u;
      }
      return null;
    }),
    countActiveAdminsExcluding: vi.fn(async (excludeId) => {
      let cnt = 0;
      for (const [id, u] of users.entries()) {
        if (String(id) === String(excludeId) || !u.is_active) continue;
        const list = assignmentsByUser.get(id) ?? [];
        if (list.some((a) => a.role_code === ROLES.ADMIN)) cnt += 1;
      }
      return cnt;
    }),
    insertUser: vi.fn(async ({ username, fullName, phone, isActive }) => {
      const id = nextId++;
      users.set(String(id), {
        id,
        username,
        full_name: fullName,
        phone,
        is_active: isActive,
        locked_until_at: null,
        active_sessions_count: 0,
        created_at: "2026-12-23T00:00:00.000Z",
        updated_at: "2026-12-23T00:00:00.000Z",
      });
      return id;
    }),
    updateUser: vi.fn(async (id, patch) => {
      const u = users.get(String(id));
      if (patch.fullName !== undefined) u.full_name = patch.fullName;
      if (patch.phone !== undefined) u.phone = patch.phone;
      if (patch.isActive !== undefined) u.is_active = patch.isActive;
    }),
    replaceUserAssignments: vi.fn(async (id, list) => {
      assignmentsByUser.set(String(id), list);
    }),
    updateUserPassword: vi.fn(async () => undefined),
    revokeAllSessionsByUserId: vi.fn(async (id) => {
      revokedUsers.push(String(id));
      const u = users.get(String(id));
      const count = u?.active_sessions_count ?? 0;
      if (u) u.active_sessions_count = 0;
      return count || 1;
    }),
  };

  const auditLogRepository = {
    recordAuditLog: vi.fn(async (entry) => {
      auditLogs.push(entry);
      return { id: auditLogs.length };
    }),
  };

  const service = createUserService({
    userRepository,
    auditLogRepository,
    passwordRounds: 4,
  });

  return { service, userRepository, auditLogRepository, users, assignmentsByUser, auditLogs, revokedUsers };
}

describe("Checklist UC-33 — Quản trị tài khoản nhân sự (Unit)", () => {
  it("TC-16 / E8: ADMIN tạo tài khoản kiêm BRANCH_OPS (SG) + SHIPPER (SG), ghi audit USER_CREATED và không trả password_hash/token_hash", async () => {
    const h = buildHarness();
    const res = await h.service.createUser({
      authUser: makeAdmin(),
      payload: {
        full_name: "Trần Kiêm Nhiệm",
        username: "0902000111",
        phone: "0902000111",
        password: "MatKhauMoi@123",
        assignments: [
          { role_code: ROLES.BRANCH_OPS, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 },
          { role_code: ROLES.SHIPPER, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 },
        ],
      },
    });
    expect(res.user.username).toBe("0902000111");
    expect(res.user.assignments).toHaveLength(2);
    expect(res.user).not.toHaveProperty("password_hash");
    expect(res.user).not.toHaveProperty("token_hash");
    expect(h.auditLogs[0].actionType).toBe(AUDIT_ACTIONS.USER_CREATED);

    // Tự sửa quyền của chính ADMIN (E8) vẫn bắt buộc ghi audit USER_UPDATED
    await h.service.updateUser({
      authUser: makeAdmin(),
      userId: 1,
      payload: { assignments: [{ role_code: ROLES.ADMIN, scope_type: SCOPE_TYPES.GLOBAL, branch_id: null }] },
    });
    expect(h.auditLogs.some((l) => l.actionType === AUDIT_ACTIONS.USER_UPDATED)).toBe(true);
  });

  it("TC-17 / E1 / E5: BRANCH_OPS gán GLOBAL hoặc 2 chi nhánh bị chặn 422 BIZ-021; vai trò ngoài ADMIN bị chặn 403 AUTH-002", async () => {
    const h = buildHarness();
    await expect(
      h.service.createUser({
        authUser: makeAdmin(),
        payload: {
          full_name: "Bếp Sai",
          username: "bepsai@nhungcogai.local",
          password: "MatKhauMoi@123",
          assignments: [{ role_code: ROLES.BRANCH_OPS, scope_type: SCOPE_TYPES.GLOBAL, branch_id: null }],
        },
      }),
    ).rejects.toMatchObject({ code: "BIZ-021" });

    await expect(
      h.service.createUser({
        authUser: makeAdmin(),
        payload: {
          full_name: "Bếp 2 CN",
          username: "bep2cn@nhungcogai.local",
          password: "MatKhauMoi@123",
          assignments: [
            { role_code: ROLES.BRANCH_OPS, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 },
            { role_code: ROLES.BRANCH_OPS, scope_type: SCOPE_TYPES.BRANCH, branch_id: 2 },
          ],
        },
      }),
    ).rejects.toMatchObject({ code: "BIZ-021" });

    const saleUser = {
      id: 2,
      assignments: [{ role_code: ROLES.SALE_CSKH, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 }],
    };
    await expect(h.service.listUsers({ authUser: saleUser, query: {} })).rejects.toMatchObject({
      code: "AUTH-002",
    });
  });

  it("TC-18 / E2 / E3: thiếu họ tên, tên đăng nhập, mật khẩu < 8 ký tự, SĐT sai định dạng hoặc họ tên quá dài bị chặn đúng mã", async () => {
    const h = buildHarness();
    await expect(
      h.service.createUser({
        authUser: makeAdmin(),
        payload: { full_name: "   ", username: "okuser@nhungcogai.local", password: "MatKhauMoi@123", assignments: [] },
      }),
    ).rejects.toMatchObject({ code: "VAL-001" });

    await expect(
      h.service.createUser({
        authUser: makeAdmin(),
        payload: { full_name: "Tên Hợp Lệ", username: "", password: "MatKhauMoi@123", assignments: [] },
      }),
    ).rejects.toMatchObject({ code: "VAL-001" });

    await expect(
      h.service.createUser({
        authUser: makeAdmin(),
        payload: { full_name: "Tên Hợp Lệ", username: "okuser@nhungcogai.local", password: "ngan", assignments: [] },
      }),
    ).rejects.toMatchObject({ code: "VAL-001" });

    await expect(
      h.service.createUser({
        authUser: makeAdmin(),
        payload: {
          full_name: "Tên Hợp Lệ",
          username: "okuser@nhungcogai.local",
          phone: "12345",
          password: "MatKhauMoi@123",
          assignments: [{ role_code: ROLES.SALE_CSKH, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 }],
        },
      }),
    ).rejects.toMatchObject({ code: "VAL-002" });

    await expect(
      h.service.createUser({
        authUser: makeAdmin(),
        payload: {
          full_name: "A".repeat(151),
          username: "okuser@nhungcogai.local",
          password: "MatKhauMoi@123",
          assignments: [{ role_code: ROLES.SALE_CSKH, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 }],
        },
      }),
    ).rejects.toMatchObject({ code: "VAL-001" });
  });

  it("TC-19 / E4: bỏ chọn toàn bộ chức vụ (assignments: []) bị chặn 422 BIZ-021 và giữ nguyên quyền cũ", async () => {
    const h = buildHarness([
      { id: 10, username: "sale1@nhungcogai.local", full_name: "Sale Một", assignments: makeAssignments(ROLES.SALE_CSKH) },
    ]);
    await expect(
      h.service.updateUser({ authUser: makeAdmin(), userId: 10, payload: { assignments: [] } }),
    ).rejects.toMatchObject({ code: "BIZ-021" });
    expect(h.assignmentsByUser.get("10")[0].role_code).toBe(ROLES.SALE_CSKH);
  });

  it("TC-20 / E6 / E7 / E9: khóa tài khoản thu hồi phiên ngay, đặt lại mật khẩu thu hồi phiên cũ, chặn tự khóa & ADMIN cuối cùng, chặn trùng định danh", async () => {
    const h = buildHarness([
      { id: 10, username: "sale1@nhungcogai.local", full_name: "Sale Một", phone: "0902000222", assignments: makeAssignments(ROLES.SALE_CSKH) },
    ]);
    const lockRes = await h.service.changeUserStatus({ authUser: makeAdmin(), userId: 10, isActive: false });
    expect(lockRes.user.is_active).toBe(false);
    expect(h.revokedUsers).toContain("10");

    const resetRes = await h.service.resetUserPassword({
      authUser: makeAdmin(),
      userId: 10,
      newPassword: "MatKhauMoi@999",
    });
    expect(resetRes.updated).toBe(true);
    expect(h.auditLogs.some((l) => l.actionType === AUDIT_ACTIONS.USER_PASSWORD_RESET)).toBe(true);
    expect(JSON.stringify(h.auditLogs)).not.toContain("MatKhauMoi@999");

    await expect(
      h.service.changeUserStatus({ authUser: makeAdmin(), userId: 1, isActive: false }),
    ).rejects.toMatchObject({ code: "BIZ-022" });

    await expect(
      h.service.createUser({
        authUser: makeAdmin(),
        payload: {
          full_name: "Trùng Tên",
          username: "sale1@nhungcogai.local",
          password: "MatKhauMoi@123",
          assignments: [{ role_code: ROLES.SALE_CSKH, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 }],
        },
      }),
    ).rejects.toMatchObject({ code: "BIZ-023" });

    await expect(h.service.getUserDetail({ authUser: makeAdmin(), userId: 999999 })).rejects.toMatchObject({
      code: "APP-002",
    });
  });
});
