/**
 * Integration test UC-29 Mức 2 trên PostgreSQL 16 thật — ADMIN sửa / xóa mềm phiếu chi vận hành.
 *
 * Đáp án tính tay chốt trước khi assert:
 *  - Quỹ Sài Gòn đầu kỳ: CASH = 500.000 đ, BANK_TRANSFER = 500.000 đ.
 *  - Phiếu APPROVED 150.000 đ BRANCH_FUND CASH duyệt → CASH 350.000 đ, UC-32 +150.000 đ.
 *  - Sửa giảm 150.000 → 100.000 cùng kênh CASH: IN 50.000 CASH → CASH 400.000 đ, UC-32 +100.000 đ.
 *  - Sửa tăng 100.000 → 300.000 cùng kênh CASH: OUT 200.000 CASH → CASH 200.000 đ, UC-32 +300.000 đ.
 *  - Đổi kênh CASH → BANK_TRANSFER (300.000 đ): IN 300.000 CASH (→ 500.000) + OUT 300.000 BANK_TRANSFER (→ 200.000).
 *  - Đổi nguồn BRANCH_FUND → EXTERNAL_OUT_OF_POCKET: IN 300.000 BANK_TRANSFER → BANK_TRANSFER 500.000.
 *  - Đổi lại BRANCH_FUND CASH 200.000: OUT 200.000 CASH → CASH 300.000, UC-32 +200.000 đ.
 *  - Xóa mềm: IN 200.000 CASH → CASH 500.000 đ, UC-32 về đúng mốc ban đầu (delta 0).
 */

import { execFileSync } from "node:child_process";

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { Pool } from "pg";

import { createApp } from "../../src/api/app.js";
import { AUDIT_ACTIONS } from "../../src/api/config/roles.js";
import { closePool } from "../../src/api/db/pool.js";
import { runMigrations } from "../../src/api/db/migrate.js";
import { formatLocalDateYmd } from "../../src/api/lib/date-vn.js";
import { runAuthSeed } from "../../seed/001_auth_seed.js";

const CONTAINER_NAME = "ncg-pg16-uc29-edit-del";
const DB_PORT = "55437";
const DB_URL = `postgres://ncg_e2e:ncg_e2e@127.0.0.1:${DB_PORT}/ncg_e2e`;
const PASSWORD = "MatKhauDev@123";
const TODAY = formatLocalDateYmd(new Date());
const MONTH_START = `${TODAY.slice(0, 8)}01`;

let app;
let pool;
let adminCookie;
let bepSgCookie;
let saleSgCookie;
let shipperSgCookie;
let ketoanCookie;
let sgBranchId;

function waitForPostgresReady(timeoutMs = 30000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      execFileSync(
        "docker",
        ["exec", CONTAINER_NAME, "pg_isready", "-h", "127.0.0.1", "-p", "5432", "-U", "ncg_e2e", "-d", "ncg_e2e"],
        { stdio: "ignore" },
      );
      return;
    } catch {
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 400);
    }
  }
  throw new Error("PostgreSQL tạm UC-29 không sẵn sàng.");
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

async function getSummary(cookie = adminCookie) {
  const res = await request(app)
    .get(`/api/cashbook/summary?branch_id=${sgBranchId}&from=${MONTH_START}&to=${TODAY}`)
    .set("Cookie", cookie);
  expect(res.status).toBe(200);
  return { CASH: res.body.balances.CASH, BANK_TRANSFER: res.body.balances.BANK_TRANSFER };
}

async function getSgPnl() {
  const res = await request(app)
    .get(`/api/reports/pnl?from=${MONTH_START}&to=${TODAY}`)
    .set("Cookie", adminCookie);
  expect(res.status).toBe(200);
  return res.body.branches.SG;
}

async function createExpense(payload = {}) {
  const res = await request(app)
    .post("/api/operating-expenses")
    .set("Cookie", adminCookie)
    .send({
      branch_id: sgBranchId,
      category: "DELIVERY_FUEL",
      expense_date: TODAY,
      amount_vnd: 150000,
      funding_source: "BRANCH_FUND",
      payment_channel: "CASH",
      note: "Phiếu test UC-29",
      ...payload,
    });
  expect(res.status).toBe(201);
  return res.body;
}

async function createApprovedExpense(payload = {}) {
  const created = await createExpense(payload);
  const approved = await request(app)
    .post(`/api/operating-expenses/${created.id}/approve`)
    .set("Cookie", adminCookie);
  expect(approved.status).toBe(200);
  return approved.body;
}

beforeAll(async () => {
  removeContainer();
  execFileSync(
    "docker",
    [
      "run", "-d", "--name", CONTAINER_NAME, "-p", `127.0.0.1:${DB_PORT}:5432`,
      "-e", "POSTGRES_USER=ncg_e2e", "-e", "POSTGRES_PASSWORD=ncg_e2e", "-e", "POSTGRES_DB=ncg_e2e",
      "postgres:16-alpine",
    ],
    { stdio: "ignore" },
  );
  waitForPostgresReady();
  process.env.DATABASE_URL = DB_URL;
  pool = new Pool({ connectionString: DB_URL });
  await runMigrations({ pool, direction: "up" });
  await runAuthSeed(pool, { password: PASSWORD });

  const bRes = await pool.query("SELECT id, code FROM branches WHERE deleted_at IS NULL");
  sgBranchId = Number(bRes.rows.find((r) => r.code === "SG").id);

  app = createApp({
    jwtSecret: "test-key-uc29-edit-del-".padEnd(40, "0"),
    passwordRounds: 4,
    loginRateLimitOptions: { enabled: false },
    customerSearchRateLimitOptions: { enabled: false },
    reportExportRateLimitOptions: { enabled: false },
  });
  adminCookie = await loginAs("admin@nhungcogai.local");
  bepSgCookie = await loginAs("bep.sg@nhungcogai.local");
  saleSgCookie = await loginAs("sale.sg@nhungcogai.local");
  shipperSgCookie = await loginAs("shipper.sg@nhungcogai.local");
  ketoanCookie = await loginAs("ketoan@nhungcogai.local");

  // Nạp quỹ đầu kỳ CASH 500.000 đ và BANK_TRANSFER 500.000 đ cho chi nhánh SG
  for (const channel of ["CASH", "BANK_TRANSFER"]) {
    const ob = await request(app)
      .post("/api/cashbook/opening-balances")
      .set("Cookie", adminCookie)
      .send({
        branch_id: sgBranchId,
        payment_channel: channel,
        direction: "IN",
        amount_vnd: 500000,
        occurred_at: TODAY,
        note: `Nạp quỹ đầu kỳ ${channel} test UC-29`,
      });
    expect(ob.status).toBe(201);
  }
}, 180000);

afterAll(async () => {
  await closePool();
  if (pool) await pool.end();
  removeContainer();
}, 30000);

describe("UC-29 Mức 2 trên PostgreSQL 16 thật — Sửa/Xóa mềm phiếu chi vận hành", () => {
  it("sửa và xóa phiếu PENDING_APPROVAL và REJECTED: không tác động sổ quỹ, giữ note cũ khi không gửi, chặn body rỗng/trường khóa", async () => {
    const created = await createExpense({ amount_vnd: 150000, note: "Phiếu chờ ban đầu" });

    // Body rỗng, trường khóa branch_id / status → 400 VAL-001
    expect((await request(app).patch(`/api/operating-expenses/${created.id}`).set("Cookie", adminCookie).send({})).status).toBe(400);
    expect((await request(app).patch(`/api/operating-expenses/${created.id}`).set("Cookie", adminCookie).send({ branch_id: 2 })).status).toBe(400);
    expect((await request(app).patch(`/api/operating-expenses/${created.id}`).set("Cookie", adminCookie).send({ status: "APPROVED" })).status).toBe(400);

    // Sửa không gửi note → giữ nguyên note cũ; không tạo sổ quỹ
    const patched = await request(app)
      .patch(`/api/operating-expenses/${created.id}`)
      .set("Cookie", adminCookie)
      .send({ amount_vnd: 180000 });
    expect(patched.status).toBe(200);
    expect(patched.body.note).toBe("Phiếu chờ ban đầu");
    expect(patched.body.amount_vnd).toBe(180000);
    expect(patched.body.status).toBe("PENDING_APPROVAL");
    expect(await getSummary()).toEqual({ CASH: 500000, BANK_TRANSFER: 500000 });

    // Xóa mềm phiếu PENDING_APPROVAL
    const delPending = await request(app)
      .delete(`/api/operating-expenses/${created.id}`)
      .set("Cookie", adminCookie);
    expect(delPending.status).toBe(200);
    expect(delPending.body.reversal_cashbook_entry_id).toBeNull();
    expect(await getSummary()).toEqual({ CASH: 500000, BANK_TRANSFER: 500000 });

    // Tạo phiếu rồi từ chối, sửa vẫn giữ nguyên REJECTED + rejection_reason
    const rejected = await createExpense({ amount_vnd: 120000, note: "Phiếu sắp bị từ chối" });
    const rej = await request(app)
      .post(`/api/operating-expenses/${rejected.id}/reject`)
      .set("Cookie", ketoanCookie)
      .send({ reason: "Thiếu hóa đơn" });
    expect(rej.status).toBe(200);

    const patchedRej = await request(app)
      .patch(`/api/operating-expenses/${rejected.id}`)
      .set("Cookie", adminCookie)
      .send({ amount_vnd: 95000, category: "FRIDGE_ELECTRICITY" });
    expect(patchedRej.status).toBe(200);
    expect(patchedRej.body.status).toBe("REJECTED");
    expect(patchedRej.body.rejection_reason).toBe("Thiếu hóa đơn");
    expect(patchedRej.body.amount_vnd).toBe(95000);

    const delRej = await request(app)
      .delete(`/api/operating-expenses/${rejected.id}`)
      .set("Cookie", adminCookie);
    expect(delRej.status).toBe(200);
    expect(delRej.body.reversal_cashbook_entry_id).toBeNull();
    expect(await getSummary()).toEqual({ CASH: 500000, BANK_TRANSFER: 500000 });
  });

  it("sửa nhiều lần đổi nguồn/kênh/số tiền trên phiếu APPROVED rồi xóa mềm: không đụng 23505, số dư quỹ & UC-32 khớp tính tay", async () => {
    const pnlBefore = await getSgPnl();
    const approved = await createApprovedExpense({
      amount_vnd: 150000,
      funding_source: "BRANCH_FUND",
      payment_channel: "CASH",
      note: "Phiếu duyệt test đa lần",
    });
    expect(await getSummary()).toEqual({ CASH: 350000, BANK_TRANSFER: 500000 });
    expect((await getSgPnl()).operating_cost_vnd).toBe(pnlBefore.operating_cost_vnd + 150000);

    // U1: giảm 150.000 → 100.000 cùng kênh CASH: IN 50.000 CASH
    const u1 = await request(app)
      .patch(`/api/operating-expenses/${approved.id}`)
      .set("Cookie", adminCookie)
      .send({ amount_vnd: 100000 });
    expect(u1.status).toBe(200);
    expect(await getSummary()).toEqual({ CASH: 400000, BANK_TRANSFER: 500000 });
    expect((await getSgPnl()).operating_cost_vnd).toBe(pnlBefore.operating_cost_vnd + 100000);

    // U2: tăng 100.000 → 300.000 cùng kênh CASH: OUT 200.000 CASH
    const u2 = await request(app)
      .patch(`/api/operating-expenses/${approved.id}`)
      .set("Cookie", adminCookie)
      .send({ amount_vnd: 300000 });
    expect(u2.status).toBe(200);
    expect(await getSummary()).toEqual({ CASH: 200000, BANK_TRANSFER: 500000 });
    expect((await getSgPnl()).operating_cost_vnd).toBe(pnlBefore.operating_cost_vnd + 300000);

    // U3: đổi kênh CASH → BANK_TRANSFER (300.000): IN 300.000 CASH + OUT 300.000 BANK_TRANSFER
    const u3 = await request(app)
      .patch(`/api/operating-expenses/${approved.id}`)
      .set("Cookie", adminCookie)
      .send({ payment_channel: "BANK_TRANSFER" });
    expect(u3.status).toBe(200);
    expect(await getSummary()).toEqual({ CASH: 500000, BANK_TRANSFER: 200000 });

    // U4: đổi nguồn BRANCH_FUND → EXTERNAL_OUT_OF_POCKET: IN 300.000 BANK_TRANSFER
    const u4 = await request(app)
      .patch(`/api/operating-expenses/${approved.id}`)
      .set("Cookie", adminCookie)
      .send({ funding_source: "EXTERNAL_OUT_OF_POCKET" });
    expect(u4.status).toBe(200);
    expect(await getSummary()).toEqual({ CASH: 500000, BANK_TRANSFER: 500000 });

    // U5: đổi lại BRANCH_FUND CASH 200.000: OUT 200.000 CASH
    const u5 = await request(app)
      .patch(`/api/operating-expenses/${approved.id}`)
      .set("Cookie", adminCookie)
      .send({ funding_source: "BRANCH_FUND", payment_channel: "CASH", amount_vnd: 200000 });
    expect(u5.status).toBe(200);
    expect(await getSummary()).toEqual({ CASH: 300000, BANK_TRANSFER: 500000 });
    expect((await getSgPnl()).operating_cost_vnd).toBe(pnlBefore.operating_cost_vnd + 200000);

    // Xóa mềm: IN 200.000 CASH → CASH 500.000, UC-32 quay lại đúng pnlBefore
    const del = await request(app)
      .delete(`/api/operating-expenses/${approved.id}`)
      .set("Cookie", adminCookie);
    expect(del.status).toBe(200);
    expect(del.body.reversal_cashbook_entry_id).toBeTruthy();
    expect(await getSummary()).toEqual({ CASH: 500000, BANK_TRANSFER: 500000 });
    expect((await getSgPnl()).operating_cost_vnd).toBe(pnlBefore.operating_cost_vnd);

    // Dòng gốc OPERATING_EXPENSE vẫn còn, các bút toán bù trừ dùng source_id = null
    const orig = await pool.query(
      "SELECT direction, amount_vnd FROM cashbook_entries WHERE source_type = 'OPERATING_EXPENSE' AND source_id = $1",
      [approved.id],
    );
    expect(orig.rows).toEqual([{ direction: "OUT", amount_vnd: 150000 }]);
    const revs = await pool.query(
      "SELECT direction, source_type, source_id, amount_vnd FROM cashbook_entries WHERE note LIKE $1 AND source_type = 'OPERATING_EXPENSE_REVERSAL'",
      [`%#${approved.id}%`],
    );
    expect(revs.rows.length).toBeGreaterThanOrEqual(6);
    expect(revs.rows.every((r) => r.source_id === null)).toBe(true);

    // GET /api/cashbook/entries lọc source_type=OPERATING_EXPENSE_REVERSAL → 200
    const entriesRes = await request(app)
      .get(`/api/cashbook/entries?branch_id=${sgBranchId}&source_type=OPERATING_EXPENSE_REVERSAL`)
      .set("Cookie", adminCookie);
    expect(entriesRes.status).toBe(200);
    expect(entriesRes.body.data.some((e) => e.source_type === "OPERATING_EXPENSE_REVERSAL")).toBe(true);

    // audit_logs ghi nhận UPDATED & DELETED
    const audits = await pool.query(
      "SELECT action_type FROM audit_logs WHERE entity_type = 'operating_expenses' AND entity_id = $1",
      [approved.id],
    );
    const types = audits.rows.map((r) => r.action_type);
    expect(types).toContain(AUDIT_ACTIONS.OPERATING_EXPENSE_UPDATED);
    expect(types).toContain(AUDIT_ACTIONS.OPERATING_EXPENSE_DELETED);
  });

  it("sửa phiếu APPROVED phát sinh OUT vượt số dư kênh đích → 409 BIZ-015; PENDING kiểm quỹ, REJECTED không kiểm quỹ", async () => {
    const approved = await createApprovedExpense({ amount_vnd: 100000, funding_source: "BRANCH_FUND", payment_channel: "CASH" });
    expect(await getSummary()).toEqual({ CASH: 400000, BANK_TRANSFER: 500000 });

    // Tăng vượt quỹ CASH → 409 BIZ-015
    const overSame = await request(app)
      .patch(`/api/operating-expenses/${approved.id}`)
      .set("Cookie", adminCookie)
      .send({ amount_vnd: 999999999 });
    expect(overSame.status).toBe(409);
    expect(overSame.body.code).toBe("BIZ-015");

    // Đổi kênh BANK_TRANSFER với số tiền 600.000 > 500.000 kênh đích → 409 BIZ-015
    const overChannel = await request(app)
      .patch(`/api/operating-expenses/${approved.id}`)
      .set("Cookie", adminCookie)
      .send({ payment_channel: "BANK_TRANSFER", amount_vnd: 600000 });
    expect(overChannel.status).toBe(409);
    expect(overChannel.body.code).toBe("BIZ-015");
    expect(await getSummary()).toEqual({ CASH: 400000, BANK_TRANSFER: 500000 });

    // Dọn phiếu này
    expect((await request(app).delete(`/api/operating-expenses/${approved.id}`).set("Cookie", adminCookie)).status).toBe(200);
    expect(await getSummary()).toEqual({ CASH: 500000, BANK_TRANSFER: 500000 });

    // PENDING_APPROVAL dùng BRANCH_FUND vượt quỹ → 409 BIZ-015
    const pending = await createExpense({ amount_vnd: 100000, funding_source: "BRANCH_FUND", payment_channel: "CASH" });
    const overPending = await request(app)
      .patch(`/api/operating-expenses/${pending.id}`)
      .set("Cookie", adminCookie)
      .send({ amount_vnd: 600000 });
    expect(overPending.status).toBe(409);
    expect(overPending.body.code).toBe("BIZ-015");

    // Chuyển sang REJECTED → không kiểm số dư, sửa 600.000 hợp lệ
    expect((await request(app).post(`/api/operating-expenses/${pending.id}/reject`).set("Cookie", ketoanCookie).send({ reason: "Không đủ quỹ" })).status).toBe(200);
    const editRej = await request(app)
      .patch(`/api/operating-expenses/${pending.id}`)
      .set("Cookie", adminCookie)
      .send({ amount_vnd: 600000 });
    expect(editRej.status).toBe(200);
    expect(editRej.body.status).toBe("REJECTED");
    expect((await request(app).delete(`/api/operating-expenses/${pending.id}`).set("Cookie", adminCookie)).status).toBe(200);
  });

  it("bấm đúp DELETE (Promise.all) trên phiếu APPROVED trả [200, 404], hoàn quỹ đúng 1 lần; gọi lại trả 404", async () => {
    const approved = await createApprovedExpense({ amount_vnd: 100000, funding_source: "BRANCH_FUND", payment_channel: "CASH" });
    expect(await getSummary()).toEqual({ CASH: 400000, BANK_TRANSFER: 500000 });

    const [d1, d2] = await Promise.all([
      request(app).delete(`/api/operating-expenses/${approved.id}`).set("Cookie", adminCookie),
      request(app).delete(`/api/operating-expenses/${approved.id}`).set("Cookie", adminCookie),
    ]);
    expect([d1.status, d2.status].sort((a, b) => a - b)).toEqual([200, 404]);
    expect(await getSummary()).toEqual({ CASH: 500000, BANK_TRANSFER: 500000 });

    const revCnt = await pool.query(
      "SELECT COUNT(*)::int AS c FROM cashbook_entries WHERE source_type = 'OPERATING_EXPENSE_REVERSAL' AND note = $1",
      [`Hoàn quỹ do xóa mềm phiếu chi vận hành #${approved.id}`],
    );
    expect(revCnt.rows[0].c).toBe(1);

    const again = await request(app).delete(`/api/operating-expenses/${approved.id}`).set("Cookie", adminCookie);
    expect(again.status).toBe(404);
    expect(again.body.code).toBe("APP-002");
  });

  it("phân quyền: ACCOUNTANT, BRANCH_OPS, SALE_CSKH, SHIPPER gọi PATCH/DELETE đều 403 AUTH-002 + audit_logs.AUTH_DENIED", async () => {
    const target = await createExpense({ amount_vnd: 50000, funding_source: "EXTERNAL_OUT_OF_POCKET" });
    const deniedBefore = await pool.query(
      "SELECT COUNT(*)::int AS c FROM audit_logs WHERE action_type = $1",
      [AUDIT_ACTIONS.AUTH_DENIED],
    );
    const cookies = [
      ["ACCOUNTANT", ketoanCookie],
      ["BRANCH_OPS", bepSgCookie],
      ["SALE_CSKH", saleSgCookie],
      ["SHIPPER", shipperSgCookie],
    ];
    for (const [, cookie] of cookies) {
      const p = await request(app)
        .patch(`/api/operating-expenses/${target.id}`)
        .set("Cookie", cookie)
        .send({ amount_vnd: 60000 });
      expect(p.status).toBe(403);
      expect(p.body.code).toBe("AUTH-002");
      const d = await request(app).delete(`/api/operating-expenses/${target.id}`).set("Cookie", cookie);
      expect(d.status).toBe(403);
      expect(d.body.code).toBe("AUTH-002");
    }
    const deniedAfter = await pool.query(
      "SELECT COUNT(*)::int AS c FROM audit_logs WHERE action_type = $1",
      [AUDIT_ACTIONS.AUTH_DENIED],
    );
    expect(deniedAfter.rows[0].c - deniedBefore.rows[0].c).toBeGreaterThanOrEqual(8);

    // Dọn phiếu test
    expect((await request(app).delete(`/api/operating-expenses/${target.id}`).set("Cookie", adminCookie)).status).toBe(200);
  });
});
