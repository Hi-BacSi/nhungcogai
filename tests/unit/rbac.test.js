import { describe, it, expect } from "vitest";

import { ROLES, SCOPE_TYPES } from "../../src/api/config/roles.js";
import {
  assertAllRolesOnBranch,
  assertBranchAccess,
  assertOwnerAccess,
  resolveAllowedBranchIds,
  validateUserRoleAssignments,
} from "../../src/api/lib/scope.js";

describe("RBAC 2 trục (Role x Branch Scope)", () => {
  it("validateUserRoleAssignments chặn tài khoản rỗng, sai scope hoặc BRANCH_OPS đa chi nhánh", () => {
    expect(validateUserRoleAssignments([])).toBe(false);
    expect(
      validateUserRoleAssignments([
        { role_code: ROLES.ADMIN, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 },
      ]),
    ).toBe(false);
    expect(
      validateUserRoleAssignments([
        { role_code: ROLES.BRANCH_OPS, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 },
        { role_code: ROLES.BRANCH_OPS, scope_type: SCOPE_TYPES.BRANCH, branch_id: 2 },
      ]),
    ).toBe(false);
    expect(
      validateUserRoleAssignments([
        { role_code: ROLES.ADMIN, scope_type: SCOPE_TYPES.GLOBAL, branch_id: null },
        { role_code: ROLES.BRANCH_OPS, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 },
        { role_code: ROLES.SHIPPER, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 },
      ]),
    ).toBe(true);
  });

  it("hợp nhất multi-role = OR nhưng phạm vi chi nhánh = AND", () => {
    const founder = {
      id: 6,
      assignments: [
        { role_code: ROLES.ADMIN, scope_type: SCOPE_TYPES.GLOBAL, branch_id: null },
        { role_code: ROLES.BRANCH_OPS, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 },
      ],
    };

    // Route cho phép ADMIN hoặc BRANCH_OPS -> ADMIN mang GLOBAL nên qua mọi chi nhánh
    expect(resolveAllowedBranchIds(founder, [ROLES.ADMIN, ROLES.BRANCH_OPS])).toEqual({
      hasAccess: true,
      isGlobal: true,
      branchIds: [],
    });

    // Route chỉ cho phép BRANCH_OPS -> chỉ được thao tác trên chi nhánh 1 (SG), bị chặn ở chi nhánh 2 (BL)
    expect(resolveAllowedBranchIds(founder, [ROLES.BRANCH_OPS])).toEqual({
      hasAccess: true,
      isGlobal: false,
      branchIds: ["1"],
    });
    expect(() => assertBranchAccess(founder, [ROLES.BRANCH_OPS], 1)).not.toThrow();
    expect(() => assertBranchAccess(founder, [ROLES.BRANCH_OPS], 2)).toThrow("AppError AUTH-002");
  });

  it("assertAllRolesOnBranch yêu cầu kiêm đồng thời SALE_CSKH + BRANCH_OPS trên cùng chi nhánh (hoặc ADMIN)", () => {
    const saleOnly = {
      id: 2,
      assignments: [
        { role_code: ROLES.SALE_CSKH, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 },
      ],
    };
    const dualSameBranch = {
      id: 9,
      assignments: [
        { role_code: ROLES.SALE_CSKH, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 },
        { role_code: ROLES.BRANCH_OPS, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 },
      ],
    };
    const dualDifferentBranch = {
      id: 10,
      assignments: [
        { role_code: ROLES.SALE_CSKH, scope_type: SCOPE_TYPES.BRANCH, branch_id: 2 },
        { role_code: ROLES.BRANCH_OPS, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 },
      ],
    };

    expect(() =>
      assertAllRolesOnBranch(saleOnly, [ROLES.SALE_CSKH, ROLES.BRANCH_OPS], 1),
    ).toThrow("AppError AUTH-002");
    expect(() =>
      assertAllRolesOnBranch(dualDifferentBranch, [ROLES.SALE_CSKH, ROLES.BRANCH_OPS], 1),
    ).toThrow("AppError AUTH-002");
    expect(() =>
      assertAllRolesOnBranch(dualSameBranch, [ROLES.SALE_CSKH, ROLES.BRANCH_OPS], 1),
    ).not.toThrow();
  });

  it("assertOwnerAccess chặn truy cập bản ghi của người khác bằng AUTH-002", () => {
    const shipper = { id: 4, assignments: [{ role_code: ROLES.SHIPPER }] };
    expect(() => assertOwnerAccess(shipper, 4)).not.toThrow();
    expect(() => assertOwnerAccess(shipper, 99)).toThrow("AppError AUTH-002");
  });
});
