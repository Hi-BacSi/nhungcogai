/**
 * seed/001_auth_seed.js — Dữ liệu mẫu giả lập cho UC-01 (chi nhánh, chức vụ, tài khoản).
 *
 * Nguyên tắc:
 *  - Chỉ dùng dữ liệu giả lập (tên tiếng Việt có dấu tự nhiên, SĐT bắt đầu bằng 0).
 *  - Idempotent 100%: chạy lại nhiều lần không trùng bản ghi, không lỗi ràng buộc.
 *  - Mật khẩu mặc định lấy từ `SEED_DEFAULT_PASSWORD` (hoặc giá trị dev cục bộ), băm bằng bcryptjs.
 */

import path from "node:path";
import { fileURLToPath } from "node:url";
import bcrypt from "bcryptjs";

import { getPool, closePool } from "../src/api/db/pool.js";

const DEFAULT_DEV_PASSWORD = process.env.SEED_DEFAULT_PASSWORD || "MatKhauDev@123";

const SEED_BRANCHES = [
  {
    code: "SG",
    name: "Sài Gòn",
    address: "123 Đường Nguyễn Đình Chiểu, Quận 3, TP. Hồ Chí Minh",
    status: "ACTIVE",
  },
  {
    code: "BL",
    name: "Bảo Lộc",
    address: null,
    status: "NOT_OPENED",
  },
];

const SEED_ROLES = [
  {
    code: "ADMIN",
    name: "Chủ shop (Admin)",
    isSingleBranchRequired: false,
    isGlobalScopeRequired: true,
  },
  {
    code: "SALE_CSKH",
    name: "Sale & CSKH",
    isSingleBranchRequired: false,
    isGlobalScopeRequired: false,
  },
  {
    code: "BRANCH_OPS",
    name: "Vận hành chi nhánh (Bếp & Kho)",
    isSingleBranchRequired: true,
    isGlobalScopeRequired: false,
  },
  {
    code: "SHIPPER",
    name: "Giao hàng (Shipper nội bộ)",
    isSingleBranchRequired: false,
    isGlobalScopeRequired: false,
  },
  {
    code: "ACCOUNTANT",
    name: "Kế toán",
    isSingleBranchRequired: false,
    isGlobalScopeRequired: true,
  },
];

const SEED_USERS = [
  {
    username: "admin@nhungcogai.local",
    fullName: "Nguyễn Minh Anh",
    phone: "0901000001",
    isActive: true,
    assignments: [{ roleCode: "ADMIN", scopeType: "GLOBAL", branchCode: null }],
  },
  {
    username: "sale.sg@nhungcogai.local",
    fullName: "Trần Thu Hà",
    phone: "0901000002",
    isActive: true,
    assignments: [{ roleCode: "SALE_CSKH", scopeType: "BRANCH", branchCode: "SG" }],
  },
  {
    username: "bep.sg@nhungcogai.local",
    fullName: "Lê Quốc Bảo",
    phone: "0901000003",
    isActive: true,
    assignments: [{ roleCode: "BRANCH_OPS", scopeType: "BRANCH", branchCode: "SG" }],
  },
  {
    username: "shipper.sg@nhungcogai.local",
    fullName: "Phạm Gia Huy",
    phone: "0901000004",
    isActive: true,
    assignments: [{ roleCode: "SHIPPER", scopeType: "BRANCH", branchCode: "SG" }],
  },
  {
    username: "ketoan@nhungcogai.local",
    fullName: "Võ Ngọc Lan",
    phone: "0901000005",
    isActive: true,
    assignments: [{ roleCode: "ACCOUNTANT", scopeType: "GLOBAL", branchCode: null }],
  },
  {
    username: "founder.sg@nhungcogai.local",
    fullName: "Đặng Thảo Vy",
    phone: "0901000006",
    isActive: true,
    assignments: [
      { roleCode: "ADMIN", scopeType: "GLOBAL", branchCode: null },
      { roleCode: "BRANCH_OPS", scopeType: "BRANCH", branchCode: "SG" },
      { roleCode: "SHIPPER", scopeType: "BRANCH", branchCode: "SG" },
    ],
  },
  {
    username: "khoa@nhungcogai.local",
    fullName: "Hoàng Văn Dũng",
    phone: "0901000007",
    isActive: false,
    assignments: [{ roleCode: "SALE_CSKH", scopeType: "BRANCH", branchCode: "SG" }],
  },
  {
    username: "chuaquyen@nhungcogai.local",
    fullName: "Bùi Thị Mai",
    phone: "0901000008",
    isActive: true,
    assignments: [],
  },
];

/** Nạp dữ liệu mẫu xác thực & phân quyền vào PostgreSQL (chạy lại nhiều lần không trùng). */
export async function runAuthSeed(pool, { password = DEFAULT_DEV_PASSWORD } = {}) {
  if (!pool) {
    throw new Error("Thiếu kết nối PostgreSQL (DATABASE_URL chưa được cấu hình).");
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const branchIdByCode = new Map();
    for (const branch of SEED_BRANCHES) {
      await client.query(
        `INSERT INTO branches (code, name, address, status)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (code) WHERE deleted_at IS NULL DO NOTHING`,
        [branch.code, branch.name, branch.address, branch.status],
      );
      const { rows } = await client.query(
        "SELECT id FROM branches WHERE code = $1 AND deleted_at IS NULL",
        [branch.code],
      );
      branchIdByCode.set(branch.code, rows[0].id);
    }

    const roleIdByCode = new Map();
    for (const role of SEED_ROLES) {
      await client.query(
        `INSERT INTO roles (code, name, is_single_branch_required, is_global_scope_required)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (code) WHERE deleted_at IS NULL DO NOTHING`,
        [role.code, role.name, role.isSingleBranchRequired, role.isGlobalScopeRequired],
      );
      const { rows } = await client.query(
        "SELECT id FROM roles WHERE code = $1 AND deleted_at IS NULL",
        [role.code],
      );
      roleIdByCode.set(role.code, rows[0].id);
    }

    for (const user of SEED_USERS) {
      await client.query(
        `INSERT INTO users (username, full_name, phone, password_hash, is_active)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (username) WHERE deleted_at IS NULL DO NOTHING`,
        [user.username, user.fullName, user.phone, passwordHash, user.isActive],
      );
      const { rows } = await client.query(
        "SELECT id FROM users WHERE username = $1 AND deleted_at IS NULL",
        [user.username],
      );
      const userId = rows[0].id;

      for (const assignment of user.assignments) {
        const roleId = roleIdByCode.get(assignment.roleCode);
        const branchId = assignment.branchCode ? branchIdByCode.get(assignment.branchCode) : null;
        await client.query(
          `INSERT INTO user_branch_roles (user_id, role_id, scope_type, branch_id, is_active)
           VALUES ($1, $2, $3, $4, true)
           ON CONFLICT (user_id, role_id, COALESCE(branch_id, 0)) WHERE deleted_at IS NULL DO NOTHING`,
          [userId, roleId, assignment.scopeType, branchId],
        );
      }
    }

    await client.query("COMMIT");
    return {
      branches: SEED_BRANCHES.length,
      roles: SEED_ROLES.length,
      users: SEED_USERS.length,
    };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

async function main() {
  const pool = getPool();
  if (!pool) {
    console.error("[seed] Thiếu biến môi trường DATABASE_URL.");
    process.exitCode = 1;
    return;
  }

  try {
    const summary = await runAuthSeed(pool);
    console.log(
      `[seed:001_auth] Đã nạp/đồng bộ an toàn: ${summary.branches} chi nhánh, ${summary.roles} chức vụ, ${summary.users} tài khoản.`,
    );
  } finally {
    await closePool();
  }
}

const isEntrypoint = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isEntrypoint) {
  main().catch((err) => {
    console.error("[seed:001_auth] Lỗi nạp dữ liệu mẫu:", err.message);
    process.exit(1);
  });
}
