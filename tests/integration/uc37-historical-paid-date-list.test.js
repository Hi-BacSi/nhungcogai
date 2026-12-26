import { execFileSync } from "node:child_process";

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { Pool } from "pg";

import { createApp } from "../../src/api/app.js";
import { closePool } from "../../src/api/db/pool.js";
import { runMigrations } from "../../src/api/db/migrate.js";
import { addDaysToYmd, formatLocalDateYmd } from "../../src/api/lib/date-vn.js";
import { runAuthSeed } from "../../seed/001_auth_seed.js";

const CONTAINER_NAME = "ncg-pg16-uc37-paid-date";
const DB_PORT = "55435";
const DB_URL = `postgres://ncg_e2e:ncg_e2e@127.0.0.1:${DB_PORT}/ncg_e2e`;
const PASSWORD = "MatKhauDev@123";
const TEST_JWT_SECRET = "test-key-orders-".padEnd(36, "0");

let app;
let pool;
let adminCookie;
let shipperCookie;
let sgBranchId;
let productId;
let today;
let paidDate10;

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
  throw new Error("PostgreSQL tạm UC-37 không sẵn sàng.");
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

function historicalPayload(paidDate, overrides = {}) {
  return {
    branch_id: sgBranchId,
    paid_date: paidDate,
    payment_method: "CASH",
    delivery_method: "SELF_PICKUP",
    is_walk_in: true,
    items: [{ product_id: productId, paid_quantity: 1 }],
    ...overrides,
  };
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
  const branchRes = await pool.query("SELECT id, code FROM branches WHERE deleted_at IS NULL");
  sgBranchId = Number(branchRes.rows.find((r) => r.code === "SG").id);

  app = createApp({
    jwtSecret: TEST_JWT_SECRET,
    passwordRounds: 4,
    loginRateLimitOptions: { enabled: false },
    customerSearchRateLimitOptions: { enabled: false },
    reportExportRateLimitOptions: { enabled: false },
  });
  adminCookie = await loginAs("admin@nhungcogai.local");
  shipperCookie = await loginAs("shipper.sg@nhungcogai.local");

  today = formatLocalDateYmd();
  paidDate10 = addDaysToYmd(today, -10);

  const prodRes = await request(app)
    .post("/api/products")
    .set("Cookie", adminCookie)
    .send({
      name: "Sữa chua nếp cẩm UC-37",
      shelf_life_days: 9,
      expiring_soon_days: 2,
      unit_sale_price_vnd: 10000,
      unit_ref_cost_vnd: 5000,
      is_loyalty_eligible: true,
    });
  expect(prodRes.status).toBe(201);
  productId = Number(prodRes.body.id);

  const batchRes = await request(app)
    .post("/api/batches")
    .set("Cookie", adminCookie)
    .send({
      branch_id: sgBranchId,
      product_id: productId,
      cooked_date: today,
      initial_quantity: 50,
      ingredient_cost_source: "MANUAL",
      ingredient_cost_vnd: 100000,
      funding_source: "EXTERNAL_OUT_OF_POCKET",
    });
  expect(batchRes.status).toBe(201);
}, 180000);

afterAll(async () => {
  await closePool();
  if (pool) await pool.end();
  removeContainer();
}, 30000);

describe("Checklist UC-37 — Hiển thị & lọc ngày mua đơn lịch sử", () => {
  let normalOrder;
  let histOrder10;
  let histOrder2;
  let histOrder5;

  it("lọc 7 ngày gần nhất loại đơn lịch sử quá khứ dù tạo hôm nay; lọc đúng paid_date trả về paid_at và mã đơn theo paid_date", async () => {
    const normalRes = await request(app)
      .post("/api/orders/counter-sales")
      .set("Cookie", adminCookie)
      .send({
        branch_id: sgBranchId,
        is_walk_in: true,
        payment_method: "CASH",
        amount_paid_vnd: 10000,
        items: [{ product_id: productId, paid_quantity: 1 }],
      });
    expect(normalRes.status).toBe(201);
    normalOrder = normalRes.body;

    const histRes = await request(app)
      .post("/api/orders/historical")
      .set("Cookie", adminCookie)
      .send(historicalPayload(paidDate10));
    expect(histRes.status).toBe(201);
    histOrder10 = histRes.body;

    const ymd10 = paidDate10.replace(/-/g, "");
    expect(histOrder10.order_code).toMatch(new RegExp(`^ORD-SG-${ymd10}-\\d{3}$`));
    expect(histOrder10.is_historical).toBe(true);

    const last7 = await request(app)
      .get(`/api/orders?from=${addDaysToYmd(today, -6)}&to=${today}&limit=50`)
      .set("Cookie", adminCookie);
    expect(last7.status).toBe(200);
    const ids7 = last7.body.data.map((o) => Number(o.id));
    expect(ids7).toContain(Number(normalOrder.id));
    expect(ids7).not.toContain(Number(histOrder10.id));

    const byPaidDate = await request(app)
      .get(`/api/orders?from=${paidDate10}&to=${paidDate10}&limit=50`)
      .set("Cookie", adminCookie);
    expect(byPaidDate.status).toBe(200);
    const matched = byPaidDate.body.data.find((o) => Number(o.id) === Number(histOrder10.id));
    expect(matched).toBeDefined();
    expect(matched.paid_at).toBeTruthy();
    expect(formatLocalDateYmd(new Date(matched.paid_at))).toBe(paidDate10);
    expect(matched.order_code).toBe(histOrder10.order_code);
  });

  it("sắp xếp mặc định xen kẽ đơn thường (created_at) và đơn lịch sử (paid_at) đúng thứ tự; fields gồm paid_at hoạt động", async () => {
    const paidDate2 = addDaysToYmd(today, -2);
    const paidDate5 = addDaysToYmd(today, -5);
    const res2 = await request(app)
      .post("/api/orders/historical")
      .set("Cookie", adminCookie)
      .send(historicalPayload(paidDate2));
    expect(res2.status).toBe(201);
    histOrder2 = res2.body;

    const res5 = await request(app)
      .post("/api/orders/historical")
      .set("Cookie", adminCookie)
      .send(historicalPayload(paidDate5));
    expect(res5.status).toBe(201);
    histOrder5 = res5.body;

    const listRes = await request(app)
      .get(`/api/orders?from=${addDaysToYmd(today, -12)}&to=${today}&limit=50`)
      .set("Cookie", adminCookie);
    expect(listRes.status).toBe(200);
    const ids = listRes.body.data.map((o) => Number(o.id));
    const idxNormal = ids.indexOf(Number(normalOrder.id));
    const idx2 = ids.indexOf(Number(histOrder2.id));
    const idx5 = ids.indexOf(Number(histOrder5.id));
    const idx10 = ids.indexOf(Number(histOrder10.id));
    expect(idxNormal).toBeGreaterThanOrEqual(0);
    expect(idxNormal).toBeLessThan(idx2);
    expect(idx2).toBeLessThan(idx5);
    expect(idx5).toBeLessThan(idx10);

    const fieldsRes = await request(app)
      .get(`/api/orders?from=${paidDate10}&to=${paidDate10}&fields=id,order_code,is_historical,paid_at,created_at`)
      .set("Cookie", adminCookie);
    expect(fieldsRes.status).toBe(200);
    const row = fieldsRes.body.data.find((o) => Number(o.id) === Number(histOrder10.id));
    expect(row).toBeDefined();
    expect(Object.keys(row).sort()).toEqual(["created_at", "id", "is_historical", "order_code", "paid_at"]);
    expect(row.paid_at).toBeTruthy();
  });

  it("sort=paid_at:desc và sort=paid_at:asc đẩy đơn chưa thu tiền (paid_at null) xuống cuối danh sách", async () => {
    const unpaidRes = await request(app)
      .post("/api/orders")
      .set("Cookie", adminCookie)
      .send({
        branch_id: sgBranchId,
        customer_phone: "0909888777",
        customer_name: "Khách chưa thu",
        delivery_method: "SELF_PICKUP",
        delivery_scheduled_at: new Date(Date.now() + 3600000).toISOString(),
        items: [{ product_id: productId, paid_quantity: 1 }],
      });
    expect(unpaidRes.status).toBe(201);
    const unpaidId = Number(unpaidRes.body.id);

    for (const dir of ["desc", "asc"]) {
      const sortRes = await request(app)
        .get(`/api/orders?from=${addDaysToYmd(today, -12)}&to=${today}&sort=paid_at:${dir}&limit=50`)
        .set("Cookie", adminCookie);
      expect(sortRes.status).toBe(200);
      const list = sortRes.body.data;
      const unpaidIdx = list.findIndex((o) => Number(o.id) === unpaidId);
      expect(unpaidIdx).toBeGreaterThanOrEqual(0);
      expect(list[unpaidIdx].paid_at).toBeNull();
      const firstNullIdx = list.findIndex((o) => o.paid_at == null);
      expect(unpaidIdx).toBeGreaterThanOrEqual(firstNullIdx);
      expect(list.slice(0, firstNullIdx).every((o) => o.paid_at != null)).toBe(true);
      expect(list.slice(firstNullIdx).every((o) => o.paid_at == null)).toBe(true);
    }
  });

  it("kiểm thử tiêu cực 4 hướng: sai định dạng/biên ngày/gửi đúp song song/chưa đăng nhập & SHIPPER", async () => {
    // (1) from sai định dạng & fields không hợp lệ
    const badFrom = await request(app).get("/api/orders?from=2026/12/01").set("Cookie", adminCookie);
    expect(badFrom.status).toBe(400);
    expect(badFrom.body.code).toBe("VAL-001");

    const badFields = await request(app).get("/api/orders?fields=id,khong_hop_le").set("Cookie", adminCookie);
    expect(badFields.status).toBe(400);
    expect(badFields.body.code).toBe("VAL-001");

    // (2) Biên ngày: paid_date tương lai, from > to, khoảng rỗng
    const futurePaid = await request(app)
      .post("/api/orders/historical")
      .set("Cookie", adminCookie)
      .send(historicalPayload(addDaysToYmd(today, 1)));
    expect(futurePaid.status).toBe(422);
    expect(futurePaid.body.code).toBe("VAL-004");

    const reversed = await request(app)
      .get(`/api/orders?from=${today}&to=${addDaysToYmd(today, -5)}`)
      .set("Cookie", adminCookie);
    expect(reversed.status).toBe(422);
    expect(reversed.body.code).toBe("VAL-005");

    const emptyRange = await request(app)
      .get(`/api/orders?from=${addDaysToYmd(today, -40)}&to=${addDaysToYmd(today, -35)}`)
      .set("Cookie", adminCookie);
    expect(emptyRange.status).toBe(200);
    expect(emptyRange.body.data).toEqual([]);
    expect(emptyRange.body.meta.total).toBe(0);

    // (3) Gửi đúp song song 2 đơn lịch sử cùng paid_date trùng ngày đã có (-001)
    const [dup1, dup2] = await Promise.all([
      request(app).post("/api/orders/historical").set("Cookie", adminCookie).send(historicalPayload(paidDate10)),
      request(app).post("/api/orders/historical").set("Cookie", adminCookie).send(historicalPayload(paidDate10)),
    ]);
    expect([dup1.status, dup2.status]).toEqual([201, 201]);
    const codes = [dup1.body.order_code, dup2.body.order_code].sort();
    const ymd10 = paidDate10.replace(/-/g, "");
    expect(codes).toEqual([`ORD-SG-${ymd10}-002`, `ORD-SG-${ymd10}-003`]);

    // (4) Chưa đăng nhập 401 AUTH-001 và SHIPPER 403 AUTH-002
    const unauth = await request(app).get("/api/orders");
    expect(unauth.status).toBe(401);
    expect(unauth.body.code).toBe("AUTH-001");

    const shipperDenied = await request(app).get("/api/orders").set("Cookie", shipperCookie);
    expect(shipperDenied.status).toBe(403);
    expect(shipperDenied.body.code).toBe("AUTH-002");
  });
});
