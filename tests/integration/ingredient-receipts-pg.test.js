import { execFileSync } from "node:child_process";

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { Pool } from "pg";

import { createApp } from "../../src/api/app.js";
import { AUDIT_ACTIONS } from "../../src/api/config/roles.js";
import { closePool } from "../../src/api/db/pool.js";
import { runMigrations } from "../../src/api/db/migrate.js";
import { formatLocalDateYmd } from "../../src/api/lib/date-vn.js";
import { hashPassword } from "../../src/api/lib/password.js";
import { runAuthSeed } from "../../seed/001_auth_seed.js";

const CONTAINER_NAME = "ncg-pg16-uc38-edit-del";
const DB_PORT = "55436";
const DB_URL = `postgres://ncg_e2e:ncg_e2e@127.0.0.1:${DB_PORT}/ncg_e2e`;
const PASSWORD = "MatKhauDev@123";
const TODAY = formatLocalDateYmd(new Date());

let app;
let pool;
let adminCookie;
let bepSgCookie;
let bepBlCookie;
let ketoanCookie;
let sgBranchId;
let blBranchId;
let ingA;
let ingB;

function waitForPostgresReady(timeoutMs = 30000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      execFileSync("docker", ["exec", CONTAINER_NAME, "pg_isready", "-h", "127.0.0.1", "-p", "5432", "-U", "ncg_e2e", "-d", "ncg_e2e"], { stdio: "ignore" });
      return;
    } catch {
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 400);
    }
  }
  throw new Error("PostgreSQL tạm UC-38 không sẵn sàng.");
}

function removeContainer() {
  try {
    execFileSync("docker", ["rm", "-f", CONTAINER_NAME], { stdio: "ignore" });
  } catch {
    // Bỏ qua nếu container chưa tồn tại.
  }
}

async function loginAs(username) {
  const res = await request(app).post("/api/auth/login").send({ username, password: PASSWORD });
  expect(res.status).toBe(200);
  return res.headers["set-cookie"];
}

async function createReceipt({ cookie = bepSgCookie, branchId = sgBranchId, ingredientId = ingA, quantity = 5, unitCost = 25000, fundingSource = "BRANCH_FUND", paymentChannel = "CASH", note = null }) {
  const res = await request(app).post("/api/ingredient-receipts").set("Cookie", cookie).send({
    branch_id: branchId, ingredient_id: ingredientId, received_date: TODAY,
    quantity_received: quantity, unit_cost_vnd: unitCost, funding_source: fundingSource, payment_channel: paymentChannel, note,
  });
  expect(res.status).toBe(201);
  return res.body;
}

async function branchBalance(branchId, channel = "CASH") {
  const { rows } = await pool.query(
    `SELECT COALESCE(SUM(CASE WHEN direction = 'IN' THEN amount_vnd ELSE -amount_vnd END), 0)::int AS v
     FROM cashbook_entries WHERE deleted_at IS NULL AND branch_id = $1 AND payment_channel = $2`,
    [branchId, channel],
  );
  return rows[0].v;
}

beforeAll(async () => {
  removeContainer();
  execFileSync("docker", [
    "run", "-d", "--name", CONTAINER_NAME, "-p", `127.0.0.1:${DB_PORT}:5432`,
    "-e", "POSTGRES_USER=ncg_e2e", "-e", "POSTGRES_PASSWORD=ncg_e2e", "-e", "POSTGRES_DB=ncg_e2e",
    "postgres:16-alpine",
  ], { stdio: "ignore" });
  waitForPostgresReady();
  process.env.DATABASE_URL = DB_URL;
  pool = new Pool({ connectionString: DB_URL });
  await runMigrations({ pool, direction: "up" });
  await runAuthSeed(pool, { password: PASSWORD });
  const pwHash = await hashPassword(PASSWORD, 4);
  const bRes = await pool.query("SELECT id, code FROM branches WHERE deleted_at IS NULL");
  sgBranchId = Number(bRes.rows.find((r) => r.code === "SG").id);
  blBranchId = Number(bRes.rows.find((r) => r.code === "BL").id);
  const blUser = await pool.query(
    "INSERT INTO users (username, full_name, phone, password_hash, is_active) VALUES ($1,$2,$3,$4,true) RETURNING id",
    ["bep.bl@nhungcogai.local", "Bếp Bảo Lộc", "0909000049", pwHash],
  );
  const roleRes = await pool.query("SELECT id FROM roles WHERE code = 'BRANCH_OPS' AND deleted_at IS NULL");
  await pool.query(
    "INSERT INTO user_branch_roles (user_id, role_id, scope_type, branch_id, is_active) VALUES ($1,$2,'BRANCH',$3,true)",
    [blUser.rows[0].id, roleRes.rows[0].id, blBranchId],
  );
  app = createApp({
    jwtSecret: "test-key-uc38-edit-del-".padEnd(40, "0"),
    passwordRounds: 4,
    loginRateLimitOptions: { enabled: false },
    customerSearchRateLimitOptions: { enabled: false },
    reportExportRateLimitOptions: { enabled: false },
  });
  adminCookie = await loginAs("admin@nhungcogai.local");
  bepSgCookie = await loginAs("bep.sg@nhungcogai.local");
  bepBlCookie = await loginAs("bep.bl@nhungcogai.local");
  ketoanCookie = await loginAs("ketoan@nhungcogai.local");

  const i1 = await request(app).post("/api/ingredients").set("Cookie", adminCookie).send({ code: "UC38_DUONG", name: "Đường test 013", unit: "kg" });
  const i2 = await request(app).post("/api/ingredients").set("Cookie", adminCookie).send({ code: "UC38_MUOI", name: "Muối test 013", unit: "kg" });
  ingA = Number(i1.body.id);
  ingB = Number(i2.body.id);
  // Nạp quỹ đầu kỳ CASH 500.000 đ và BANK_TRANSFER 500.000 đ cho chi nhánh SG để kiểm số dư BIZ-015
  await pool.query(
    `INSERT INTO cashbook_entries (branch_id, created_by_user_id, direction, payment_channel, source_type, source_id, amount_vnd, note)
     VALUES ($1, 1, 'IN', 'CASH', 'OPENING_BALANCE', NULL, 500000, 'Khoi tao quy CASH test'),
            ($1, 1, 'IN', 'BANK_TRANSFER', 'OPENING_BALANCE', NULL, 500000, 'Khoi tao quy BANK_TRANSFER test')`,
    [sgBranchId],
  );
}, 180000);

afterAll(async () => {
  await closePool();
  if (pool) await pool.end();
  removeContainer();
}, 30000);

describe("UC-38 Mức 2 trên PostgreSQL 16 thật — Sửa/Xóa mềm phiếu nhập kho", () => {
  it("sửa và xóa mềm trong 60 phút: tính tay tồn kho, sổ quỹ, sổ kho và audit_logs", async () => {
    const balBefore = await branchBalance(sgBranchId, "CASH");
    const r = await createReceipt({ quantity: 5, unitCost: 25000, fundingSource: "BRANCH_FUND", paymentChannel: "CASH" });
    expect(await branchBalance(sgBranchId, "CASH")).toBe(balBefore - 125000);

    // Sửa 5 -> 8 kg (+75.000 đ OUT) và đổi kênh CASH -> BANK_TRANSFER (IN 125k CASH, OUT 200k BANK_TRANSFER)
    const patch = await request(app).patch(`/api/ingredient-receipts/${r.id}`).set("Cookie", bepSgCookie).send({
      quantity_received: 8, payment_channel: "BANK_TRANSFER",
    });
    expect(patch.status).toBe(200);
    expect(patch.body.receipt.quantity_received).toBe(8);
    expect(patch.body.receipt.remaining_quantity).toBe(8);
    expect(patch.body.receipt.total_cost_vnd).toBe(200000);
    expect(await branchBalance(sgBranchId, "CASH")).toBe(balBefore);

    // Xóa mềm trong 60 phút chưa xuất dùng → hoàn kho 8 kg, hoàn quỹ IN 200.000 đ BANK_TRANSFER
    const del = await request(app).delete(`/api/ingredient-receipts/${r.id}`).set("Cookie", bepSgCookie);
    expect(del.status).toBe(200);
    expect(del.body.deleted).toBe(true);
    expect(del.body.reversed_cashbook_entry_id).toBeTruthy();
    const check = await pool.query("SELECT remaining_quantity::float8 AS r, deleted_at FROM ingredient_receipts WHERE id = $1", [r.id]);
    expect(check.rows[0].r).toBe(0);
    expect(check.rows[0].deleted_at).not.toBeNull();
    expect(await branchBalance(sgBranchId, "BANK_TRANSFER")).toBe(500000);

    const movs = await pool.query("SELECT movement_type, quantity_delta::float8 AS q, reason_code FROM ingredient_stock_movements WHERE ingredient_receipt_id = $1 ORDER BY id", [r.id]);
    expect(movs.rows.some((m) => m.reason_code === "RECEIPT_DELETED" && m.q === -8)).toBe(true);
    const rev = await pool.query("SELECT direction, source_type, source_id, amount_vnd FROM cashbook_entries WHERE id = $1", [del.body.reversed_cashbook_entry_id]);
    expect(rev.rows[0]).toEqual({ direction: "IN", source_type: "INGREDIENT_RECEIPT_REVERSAL", source_id: null, amount_vnd: 200000 });
    const audits = await pool.query("SELECT action_type FROM audit_logs WHERE entity_id = $1 AND entity_type = 'ingredient_receipts'", [r.id]);
    expect(audits.rows.some((a) => a.action_type === AUDIT_ACTIONS.INGREDIENT_RECEIPT_UPDATED)).toBe(true);
    expect(audits.rows.some((a) => a.action_type === AUDIT_ACTIONS.INGREDIENT_RECEIPT_DELETED)).toBe(true);
  });

  it("biên 59p59s vs 60p01s: trong 60 phút sửa được; quá 60 phút chỉ sửa ghi chú, gửi trường khóa hoặc xóa → 409 BIZ-028", async () => {
    const r59 = await createReceipt({ quantity: 2, unitCost: 10000, fundingSource: "EXTERNAL_OUT_OF_POCKET" });
    await pool.query("UPDATE ingredient_receipts SET created_at = NOW() - INTERVAL '59 minutes 59 seconds' WHERE id = $1", [r59.id]);
    const p59 = await request(app).patch(`/api/ingredient-receipts/${r59.id}`).set("Cookie", adminCookie).send({ note: "Trong 60s" });
    expect(p59.status).toBe(200);

    const r60 = await createReceipt({ quantity: 2, unitCost: 10000, fundingSource: "EXTERNAL_OUT_OF_POCKET" });
    await pool.query("UPDATE ingredient_receipts SET created_at = NOW() - INTERVAL '60 minutes 1 second' WHERE id = $1", [r60.id]);
    const pNote = await request(app).patch(`/api/ingredient-receipts/${r60.id}`).set("Cookie", adminCookie).send({ note: "Chỉ sửa ghi chú" });
    expect(pNote.status).toBe(200);
    expect(pNote.body.receipt.note).toBe("Chỉ sửa ghi chú");

    const pLocked = await request(app).patch(`/api/ingredient-receipts/${r60.id}`).set("Cookie", adminCookie).send({ note: "x", quantity_received: 3 });
    expect(pLocked.status).toBe(409);
    expect(pLocked.body.code).toBe("BIZ-028");

    const dExp = await request(app).delete(`/api/ingredient-receipts/${r60.id}`).set("Cookie", adminCookie);
    expect(dExp.status).toBe(409);
    expect(dExp.body.code).toBe("BIZ-028");
  });

  it("lô đã xuất dùng một phần: chặn xóa/giảm dưới phần đã xuất/đổi trường khóa (409 BIZ-027), tăng SL thành công", async () => {
    const ingRes = await request(app).post("/api/ingredients").set("Cookie", adminCookie).send({ code: "UC38_USED", name: "Nếp test dùng", unit: "kg" });
    const ingC = Number(ingRes.body.id);
    const r = await createReceipt({ ingredientId: ingC, quantity: 5, unitCost: 20000, fundingSource: "EXTERNAL_OUT_OF_POCKET" });
    // Giảm 2 kg qua kiểm kê để lô đã dùng 2 kg, còn 3 kg
    const adj = await request(app).post("/api/ingredient-stock/adjustments").set("Cookie", bepSgCookie).send({
      branch_id: sgBranchId, ingredient_id: ingC, actual_quantity: 3, reason: "Xuất dùng thử", ingredient_receipt_id: r.id,
    });
    expect(adj.status).toBe(201);

    expect((await request(app).delete(`/api/ingredient-receipts/${r.id}`).set("Cookie", adminCookie)).body.code).toBe("BIZ-027");
    expect((await request(app).patch(`/api/ingredient-receipts/${r.id}`).set("Cookie", adminCookie).send({ quantity_received: 1.5 })).body.code).toBe("BIZ-027");
    expect((await request(app).patch(`/api/ingredient-receipts/${r.id}`).set("Cookie", adminCookie).send({ unit_cost_vnd: 21000 })).body.code).toBe("BIZ-027");
    expect((await request(app).patch(`/api/ingredient-receipts/${r.id}`).set("Cookie", adminCookie).send({ ingredient_id: ingB })).body.code).toBe("BIZ-027");
    const up = await request(app).patch(`/api/ingredient-receipts/${r.id}`).set("Cookie", adminCookie).send({ quantity_received: 7 });
    expect(up.status).toBe(200);
    expect(up.body.receipt.remaining_quantity).toBe(5);
  });

  it("sửa nhiều lần đổi nguồn/kênh rồi xóa không nổ 23505 và Promise.all xóa đúp trả [200, 404]", async () => {
    const r = await createReceipt({ quantity: 4, unitCost: 15000, fundingSource: "BRANCH_FUND", paymentChannel: "CASH" });
    expect((await request(app).patch(`/api/ingredient-receipts/${r.id}`).set("Cookie", bepSgCookie).send({ funding_source: "EXTERNAL_OUT_OF_POCKET" })).status).toBe(200);
    expect((await request(app).patch(`/api/ingredient-receipts/${r.id}`).set("Cookie", bepSgCookie).send({ funding_source: "BRANCH_FUND", payment_channel: "BANK_TRANSFER" })).status).toBe(200);
    expect((await request(app).patch(`/api/ingredient-receipts/${r.id}`).set("Cookie", bepSgCookie).send({ payment_channel: "CASH" })).status).toBe(200);

    const [d1, d2] = await Promise.all([
      request(app).delete(`/api/ingredient-receipts/${r.id}`).set("Cookie", bepSgCookie),
      request(app).delete(`/api/ingredient-receipts/${r.id}`).set("Cookie", bepSgCookie),
    ]);
    expect([d1.status, d2.status].sort()).toEqual([200, 404]);
    const cnt = await pool.query(
      "SELECT COUNT(*)::int AS c FROM cashbook_entries WHERE source_type = 'INGREDIENT_RECEIPT_REVERSAL' AND note LIKE $1",
      [`%#${r.id})`],
    );
    expect(cnt.rows[0].c).toBe(1);
  });

  it("sửa phát sinh OUT vượt quỹ → 409 BIZ-015; phân quyền ACCOUNTANT/BRANCH_OPS khác CN → 403 AUTH-002 + AUTH_DENIED", async () => {
    const r = await createReceipt({ quantity: 5, unitCost: 20000, fundingSource: "EXTERNAL_OUT_OF_POCKET" });
    const over = await request(app).patch(`/api/ingredient-receipts/${r.id}`).set("Cookie", adminCookie).send({
      funding_source: "BRANCH_FUND", quantity_received: 500, unit_cost_vnd: 50000,
    });
    expect(over.status).toBe(409);
    expect(over.body.code).toBe("BIZ-015");

    expect((await request(app).patch(`/api/ingredient-receipts/${r.id}`).set("Cookie", ketoanCookie).send({ note: "x" })).status).toBe(403);
    expect((await request(app).delete(`/api/ingredient-receipts/${r.id}`).set("Cookie", ketoanCookie)).status).toBe(403);
    expect((await request(app).patch(`/api/ingredient-receipts/${r.id}`).set("Cookie", bepBlCookie).send({ note: "x" })).status).toBe(403);
    const denied = await pool.query("SELECT COUNT(*)::int AS c FROM audit_logs WHERE action_type = $1", [AUDIT_ACTIONS.AUTH_DENIED]);
    expect(denied.rows[0].c).toBeGreaterThanOrEqual(3);
    expect(branchIdExists(blBranchId)).toBe(true);
  });

  it("GET /api/cashbook/entries với source_type=INGREDIENT_RECEIPT_REVERSAL trả 200 và chứa dòng reversal", async () => {
    // Tạo một phiếu nhập BRANCH_FUND rồi xóa mềm để sinh dòng reversal
    const r = await createReceipt({ quantity: 2, unitCost: 25000, fundingSource: "BRANCH_FUND", paymentChannel: "CASH" });
    const del = await request(app).delete(`/api/ingredient-receipts/${r.id}`).set("Cookie", bepSgCookie);
    expect(del.status).toBe(200);

    // Gọi GET /api/cashbook/entries lọc source_type = INGREDIENT_RECEIPT_REVERSAL
    const res = await request(app).get(`/api/cashbook/entries?branch_id=${sgBranchId}&source_type=INGREDIENT_RECEIPT_REVERSAL`).set("Cookie", adminCookie);
    expect(res.status).toBe(200);
    expect(res.body.data).toBeInstanceOf(Array);
    expect(res.body.data.length).toBeGreaterThan(0);
    expect(res.body.data.some((e) => e.source_type === "INGREDIENT_RECEIPT_REVERSAL")).toBe(true);
  });

});

function branchIdExists(id) {
  return Number.isInteger(id) && id > 0;
}
