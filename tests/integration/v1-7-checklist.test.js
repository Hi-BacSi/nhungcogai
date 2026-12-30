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

const CONTAINER_NAME = "ncg-pg16-v17-int";
const DB_PORT = "55434";
const DB_URL = `postgres://ncg_e2e:ncg_e2e@127.0.0.1:${DB_PORT}/ncg_e2e`;
const PASSWORD = "MatKhauDev@123";
const TODAY = formatLocalDateYmd(new Date());
const MONTH_START = `${TODAY.slice(0, 7)}-01`;

let app;
let pool;
let adminCookie;
let bepCookie;
let ketoanCookie;
let saleCookie;
let shipperCookie;
let sgBranchId;
let blBranchId;
let adminUserId;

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
  throw new Error("PostgreSQL tạm v1.7 không sẵn sàng.");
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

async function createIngredient(code, name, unit) {
  const res = await request(app).post("/api/ingredients").set("Cookie", adminCookie).send({ code, name, unit });
  expect(res.status).toBe(201);
  return Number(res.body.id);
}

async function createProduct(name) {
  const res = await request(app).post("/api/products").set("Cookie", adminCookie).send({
    name, shelf_life_days: 9, expiring_soon_days: 2, unit_sale_price_vnd: 9000, unit_ref_cost_vnd: 4500,
  });
  expect(res.status).toBe(201);
  return Number(res.body.id);
}

async function createRecipe({ branchId = sgBranchId, productId, name, std = 63, items }) {
  const res = await request(app).post("/api/recipes").set("Cookie", adminCookie).send({
    branch_id: branchId, product_id: productId, name, standard_output_quantity: std, items,
  });
  expect(res.status).toBe(201);
  return res.body;
}

async function addReceipt({ cookie = bepCookie, branchId = sgBranchId, ingredientId, receivedDate, quantity, unitCost, fundingSource = "EXTERNAL_OUT_OF_POCKET", note = null }) {
  const res = await request(app).post("/api/ingredient-receipts").set("Cookie", cookie).send({
    branch_id: branchId, ingredient_id: ingredientId, received_date: receivedDate,
    quantity_received: quantity, unit_cost_vnd: unitCost, funding_source: fundingSource, payment_channel: "CASH", note,
  });
  expect(res.status).toBe(201);
  return res.body;
}

async function makeStockedRecipeProduct({ codePrefix, recipeItems }) {
  const productId = await createProduct(`SP ${codePrefix}`);
  const ingredientMap = {};
  const recipeLines = [];
  for (const item of recipeItems) {
    const id = await createIngredient(`${codePrefix}_${item.code}`, `${item.name} ${codePrefix}`, item.unit);
    ingredientMap[item.code] = id;
    recipeLines.push({ ingredient_id: id, quantity_per_batch: item.perBatch });
    for (const lot of item.lots ?? []) {
      await addReceipt({ ingredientId: id, receivedDate: lot.date, quantity: lot.quantity, unitCost: lot.unitCost });
    }
  }
  const recipe = await createRecipe({ productId, name: `ĐM ${codePrefix}`, std: 63, items: recipeLines });
  return { productId, recipe, ingredientMap };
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
  const branchRes = await pool.query("SELECT id, code FROM branches WHERE deleted_at IS NULL");
  sgBranchId = Number(branchRes.rows.find((r) => r.code === "SG").id);
  blBranchId = Number(branchRes.rows.find((r) => r.code === "BL").id);
  adminUserId = (await pool.query("SELECT id FROM users WHERE username = 'admin@nhungcogai.local'")).rows[0].id;
  app = createApp({
    jwtSecret: "test-key-v17-int-".padEnd(40, "0"),
    passwordRounds: 4,
    loginRateLimitOptions: { enabled: false },
    customerSearchRateLimitOptions: { enabled: false },
    reportExportRateLimitOptions: { enabled: false },
  });
  adminCookie = await loginAs("admin@nhungcogai.local");
  bepCookie = await loginAs("bep.sg@nhungcogai.local");
  ketoanCookie = await loginAs("ketoan@nhungcogai.local");
  saleCookie = await loginAs("sale.sg@nhungcogai.local");
  shipperCookie = await loginAs("shipper.sg@nhungcogai.local");
}, 180000);

afterAll(async () => {
  await closePool();
  if (pool) await pool.end();
  removeContainer();
}, 30000);

describe("Checklist v1.7 — Kho nguyên liệu & Định mức", () => {
  describe("Tầng Integration trên PostgreSQL 16 thật", () => {
    it("FIFO 126 hũ: trừ 3 hộp Lô 1 + 1 hộp Lô 2 = 42.000 đồng sữa tươi, không ghi thêm cashbook_entries", async () => {
      const { productId, ingredientMap } = await makeStockedRecipeProduct({
        codePrefix: "FIFO",
        recipeItems: [
          { code: "HU", name: "Hũ", unit: "hũ", perBatch: 63, lots: [{ date: "2026-12-01", quantity: 200, unitCost: 1000 }] },
          { code: "SUA", name: "Sữa tươi", unit: "hộp", perBatch: 2, lots: [
            { date: "2026-12-01", quantity: 3, unitCost: 10000 },
            { date: "2026-12-05", quantity: 5, unitCost: 12000 },
          ] },
          { code: "SD", name: "Sữa đặc", unit: "hộp", perBatch: 2, lots: [{ date: "2026-12-01", quantity: 10, unitCost: 10000 }] },
          { code: "NEP", name: "Nếp", unit: "kg", perBatch: 0.5, lots: [{ date: "2026-12-01", quantity: 2, unitCost: 40000 }] },
          { code: "DUONG", name: "Đường", unit: "kg", perBatch: 0.8, lots: [{ date: "2026-12-01", quantity: 5, unitCost: 20000 }] },
          { code: "MUOI", name: "Muối", unit: "kg", perBatch: 0.02, lots: [{ date: "2026-12-01", quantity: 1, unitCost: 50000 }] },
        ],
      });
      const cashbookBefore = (await pool.query("SELECT COUNT(*)::int AS c FROM cashbook_entries")).rows[0].c;
      const res = await request(app).post("/api/batches").set("Cookie", bepCookie).send({
        product_id: productId, cooked_date: "2026-12-20", initial_quantity: 126, ingredient_cost_source: "RECIPE",
      });
      expect(res.status).toBe(201);
      expect(res.body.ingredient_cost_source).toBe("RECIPE");
      expect(res.body.funding_source).toBe("INGREDIENT_STOCK");
      expect(res.body.ingredient_cost_vnd).toBe(282000);
      expect(res.body.unit_actual_cost_vnd).toBe(Math.round(282000 / 126));

      const lots = await pool.query(
        "SELECT TO_CHAR(received_date, 'YYYY-MM-DD') AS d, remaining_quantity::float8 AS r FROM ingredient_receipts WHERE ingredient_id = $1 ORDER BY received_date ASC",
        [ingredientMap.SUA],
      );
      expect(lots.rows).toEqual([
        { d: "2026-12-01", r: 0 },
        { d: "2026-12-05", r: 4 },
      ]);
      const snap = await pool.query(
        `SELECT quantity_used::float8 AS q, unit_cost_vnd AS u, total_cost_vnd AS t
           FROM production_batch_ingredients
          WHERE production_batch_id = $1 AND ingredient_id = $2 ORDER BY id`,
        [res.body.id, ingredientMap.SUA],
      );
      expect(snap.rows).toEqual([
        { q: 3, u: 10000, t: 30000 },
        { q: 1, u: 12000, t: 12000 },
      ]);
      const cashbookAfter = (await pool.query("SELECT COUNT(*)::int AS c FROM cashbook_entries")).rows[0].c;
      expect(cashbookAfter).toBe(cashbookBefore);
      const movements = await pool.query(
        "SELECT movement_type, quantity_delta::float8 AS d FROM ingredient_stock_movements WHERE production_batch_id = $1",
        [res.body.id],
      );
      expect(movements.rows).toHaveLength(7);
      expect(movements.rows.every((m) => m.movement_type === "ISSUE_BATCH" && m.d < 0)).toBe(true);
    });

    it("nhập kho BRANCH_FUND ghi đúng 1 dòng cashbook OUT; EXTERNAL_OUT_OF_POCKET không trừ quỹ", async () => {
      const ingId = await createIngredient("CB_TEST", "Nguyên liệu quỹ", "kg");
      const before = (await pool.query("SELECT COUNT(*)::int AS c FROM cashbook_entries")).rows[0].c;
      const resFund = await request(app).post("/api/ingredient-receipts").set("Cookie", bepCookie).send({
        ingredient_id: ingId, received_date: "2026-12-24", quantity_received: 2, unit_cost_vnd: 25000, funding_source: "BRANCH_FUND",
      });
      expect(resFund.status).toBe(201);
      const entries = await pool.query(
        "SELECT direction, source_type, amount_vnd FROM cashbook_entries WHERE source_type = 'INGREDIENT_RECEIPT' AND source_id = $1",
        [resFund.body.id],
      );
      expect(entries.rows).toEqual([{ direction: "OUT", source_type: "INGREDIENT_RECEIPT", amount_vnd: 50000 }]);
      const filteredCashbook = await request(app)
        .get("/api/cashbook/entries?source_type=INGREDIENT_RECEIPT&limit=100")
        .set("Cookie", ketoanCookie);
      expect(filteredCashbook.status).toBe(200);
      expect(
        filteredCashbook.body.data.some(
          (e) => e.source_type === "INGREDIENT_RECEIPT" && e.amount_vnd === 50000 && e.direction === "OUT",
        ),
      ).toBe(true);
      const resExt = await request(app).post("/api/ingredient-receipts").set("Cookie", bepCookie).send({
        ingredient_id: ingId, received_date: "2026-12-24", quantity_received: 2, unit_cost_vnd: 25000, funding_source: "EXTERNAL_OUT_OF_POCKET",
      });
      expect(resExt.status).toBe(201);
      const after = (await pool.query("SELECT COUNT(*)::int AS c FROM cashbook_entries")).rows[0].c;
      expect(after).toBe(before + 1);
    });

    it("hồi quy lọc ngày phiếu nhập: cùng 1 ngày 2026-12-26 và kỳ mặc định không mất phiếu hôm nay", async () => {
      const ingId = await createIngredient("DATE_FILTER", "Nguyên liệu lọc ngày", "kg");
      const todayRes = await request(app).post("/api/ingredient-receipts").set("Cookie", bepCookie).send({
        ingredient_id: ingId, received_date: "2026-12-26", quantity_received: 3, unit_cost_vnd: 10000, funding_source: "EXTERNAL_OUT_OF_POCKET",
      });
      expect(todayRes.status).toBe(201);
      const oldRes = await request(app).post("/api/ingredient-receipts").set("Cookie", bepCookie).send({
        ingredient_id: ingId, received_date: "2026-12-20", quantity_received: 2, unit_cost_vnd: 10000, funding_source: "EXTERNAL_OUT_OF_POCKET",
      });
      expect(oldRes.status).toBe(201);

      const sameDay = await request(app)
        .get("/api/ingredient-receipts?from=2026-12-26&to=2026-12-26")
        .set("Cookie", bepCookie);
      expect(sameDay.status).toBe(200);
      expect(sameDay.body.data.map((r) => r.id)).toContain(todayRes.body.id);
      expect(sameDay.body.data.map((r) => r.id)).not.toContain(oldRes.body.id);

      const defaultRange = await request(app).get("/api/ingredient-receipts").set("Cookie", bepCookie);
      expect(defaultRange.status).toBe(200);
      const returnedIds = defaultRange.body.data.map((r) => r.id);
      expect(returnedIds).toContain(todayRes.body.id);
      expect(returnedIds).toContain(oldRes.body.id);
    });

    it("mẻ 64 hũ nhân tỷ lệ 64/63 đúng và cộng đúng giá vốn vào UC-32 (SCR-09)", async () => {
      const { productId } = await makeStockedRecipeProduct({
        codePrefix: "UC32",
        recipeItems: [
          { code: "HU", name: "Hũ", unit: "hũ", perBatch: 63, lots: [{ date: "2026-12-01", quantity: 100, unitCost: 1000 }] },
          { code: "SUA", name: "Sữa", unit: "hộp", perBatch: 2, lots: [{ date: "2026-12-01", quantity: 5, unitCost: 10000 }] },
        ],
      });
      const batchRes = await request(app).post("/api/batches").set("Cookie", bepCookie).send({
        product_id: productId, cooked_date: TODAY, initial_quantity: 64, ingredient_cost_source: "RECIPE",
      });
      expect(batchRes.status).toBe(201);
      // 64 hũ * 1000 + 2.032 * 10000 = 64000 + 20320 = 84320 -> unit 1318
      expect(batchRes.body.ingredient_cost_vnd).toBe(84320);
      expect(batchRes.body.unit_actual_cost_vnd).toBe(1318);

      const saleRes = await request(app).post("/api/orders/counter-sales").set("Cookie", adminCookie).send({
        branch_id: sgBranchId, is_walk_in: true, payment_method: "CASH", amount_paid_vnd: 45000,
        items: [{ product_id: productId, paid_quantity: 5 }],
      });
      expect(saleRes.status).toBe(201);
      const pnl = await request(app).get(`/api/reports/pnl?from=${MONTH_START}&to=${TODAY}`).set("Cookie", adminCookie);
      expect(pnl.status).toBe(200);
      expect(pnl.body.branches.SG.cogs_vnd).toBe(6590);
    });

    it("thiếu 1 nguyên liệu → 409 BIZ-024 và rollback nguyên vẹn; chưa có định mức → 422 BIZ-026", async () => {
      const { productId, ingredientMap } = await makeStockedRecipeProduct({
        codePrefix: "SHORT",
        recipeItems: [
          { code: "HU", name: "Hũ", unit: "hũ", perBatch: 63, lots: [{ date: "2026-12-01", quantity: 100, unitCost: 1000 }] },
          { code: "SUA", name: "Sữa", unit: "hộp", perBatch: 2, lots: [{ date: "2026-12-01", quantity: 1, unitCost: 10000 }] },
        ],
      });
      const before = await pool.query("SELECT COUNT(*)::int AS c FROM production_batches");
      const res = await request(app).post("/api/batches").set("Cookie", bepCookie).send({
        product_id: productId, cooked_date: "2026-12-20", initial_quantity: 63, ingredient_cost_source: "RECIPE",
      });
      expect(res.status).toBe(409);
      expect(res.body.code).toBe("BIZ-024");
      const after = await pool.query("SELECT COUNT(*)::int AS c FROM production_batches");
      expect(after.rows[0].c).toBe(before.rows[0].c);
      const hudung = await pool.query("SELECT remaining_quantity::float8 AS r FROM ingredient_receipts WHERE ingredient_id = $1", [ingredientMap.HU]);
      expect(hudung.rows[0].r).toBe(100);
      const sua = await pool.query("SELECT remaining_quantity::float8 AS r FROM ingredient_receipts WHERE ingredient_id = $1", [ingredientMap.SUA]);
      expect(sua.rows[0].r).toBe(1);

      const noRecipeProduct = await createProduct("SP Không Định Mức");
      const resNoRecipe = await request(app).post("/api/batches").set("Cookie", bepCookie).send({
        product_id: noRecipeProduct, cooked_date: "2026-12-20", initial_quantity: 63, ingredient_cost_source: "RECIPE",
      });
      expect(resNoRecipe.status).toBe(422);
      expect(resNoRecipe.body.code).toBe("BIZ-026");
    });

    it("phân quyền: BRANCH_OPS chặn sửa định mức 403; ACCOUNTANT chỉ xem SG, chéo BL 403 + AUTH_DENIED; SALE/SHIPPER 403", async () => {
      const ingId = await createIngredient("PERM_ING", "Nguyên liệu phân quyền", "kg");
      const productId = await createProduct("SP Phân Quyền");
      const recipeSg = await createRecipe({ productId, name: "ĐM SG", items: [{ ingredient_id: ingId, quantity_per_batch: 1 }] });
      await createRecipe({ branchId: blBranchId, productId: await createProduct("SP Phân Quyền BL"), name: "ĐM BL", items: [{ ingredient_id: ingId, quantity_per_batch: 1 }] });

      const bepCreate = await request(app).post("/api/recipes").set("Cookie", bepCookie).send({
        branch_id: sgBranchId, product_id: productId, name: "Cố tạo", items: [{ ingredient_id: ingId, quantity_per_batch: 1 }],
      });
      expect(bepCreate.status).toBe(403);
      expect(bepCreate.body.code).toBe("AUTH-002");
      const bepPatch = await request(app).patch(`/api/recipes/${recipeSg.id}`).set("Cookie", bepCookie).send({ name: "Cố sửa" });
      expect(bepPatch.status).toBe(403);
      expect(bepPatch.body.code).toBe("AUTH-002");

      const ktList = await request(app).get("/api/recipes").set("Cookie", ketoanCookie);
      expect(ktList.status).toBe(200);
      expect(ktList.body.data.every((r) => Number(r.branch_id) === Number(sgBranchId))).toBe(true);
      const auditBefore = (await pool.query("SELECT COUNT(*)::int AS c FROM audit_logs WHERE action_type = 'AUTH_DENIED'")).rows[0].c;
      const ktCross = await request(app).get(`/api/recipes?branch_id=${blBranchId}`).set("Cookie", ketoanCookie);
      expect(ktCross.status).toBe(403);
      expect(ktCross.body.code).toBe("AUTH-002");
      const auditAfter = (await pool.query("SELECT COUNT(*)::int AS c FROM audit_logs WHERE action_type = 'AUTH_DENIED'")).rows[0].c;
      expect(auditAfter).toBeGreaterThan(auditBefore);

      for (const cookie of [saleCookie, shipperCookie]) {
        expect((await request(app).get("/api/ingredients").set("Cookie", cookie)).status).toBe(403);
        expect((await request(app).get("/api/recipes").set("Cookie", cookie)).status).toBe(403);
        expect((await request(app).post("/api/ingredient-receipts").set("Cookie", cookie).send({
          ingredient_id: ingId, received_date: "2026-12-24", quantity_received: 1, unit_cost_vnd: 1000,
        })).status).toBe(403);
      }
    });

    it("tiêu cực 4 hướng: thiếu trường/BIZ-010/VAL-003, tương lai/note 500/BIZ-024/BIZ-026, gửi đúp FOR UPDATE không âm tồn, 401 chưa đăng nhập", async () => {
      const ingId = await createIngredient("NEG_ING", "Nguyên liệu tiêu cực", "kg");

      // Hướng 1: thiếu trường, thiếu lý do kiểm kê, số lượng <= 0
      expect((await request(app).post("/api/ingredient-receipts").set("Cookie", bepCookie).send({ ingredient_id: ingId })).status).toBe(400);
      const noReason = await request(app).post("/api/ingredient-stock/adjustments").set("Cookie", bepCookie).send({
        ingredient_id: ingId, actual_quantity: 1, reason: "",
      });
      expect(noReason.status).toBe(422);
      expect(noReason.body.code).toBe("BIZ-010");
      const zeroQty = await request(app).post("/api/ingredient-receipts").set("Cookie", bepCookie).send({
        ingredient_id: ingId, received_date: "2026-12-24", quantity_received: 0, unit_cost_vnd: 1000,
      });
      expect(zeroQty.status).toBe(422);
      expect(zeroQty.body.code).toBe("VAL-003");

      // Hướng 2: ngày tương lai, chuỗi 500/501 ký tự, thiếu tồn, chưa có định mức
      const futureRes = await request(app).post("/api/ingredient-receipts").set("Cookie", bepCookie).send({
        ingredient_id: ingId, received_date: "2099-01-01", quantity_received: 1, unit_cost_vnd: 1000,
      });
      expect(futureRes.status).toBe(422);
      expect(futureRes.body.code).toBe("VAL-004");
      const note500 = await request(app).post("/api/ingredient-receipts").set("Cookie", bepCookie).send({
        ingredient_id: ingId, received_date: "2026-12-24", quantity_received: 1, unit_cost_vnd: 1000, note: "x".repeat(500),
      });
      expect(note500.status).toBe(201);
      const note501 = await request(app).post("/api/ingredient-receipts").set("Cookie", bepCookie).send({
        ingredient_id: ingId, received_date: "2026-12-24", quantity_received: 1, unit_cost_vnd: 1000, note: "x".repeat(501),
      });
      expect(note501.status).toBe(400);
      expect(note501.body.code).toBe("VAL-001");

      // Hướng 3: gửi đúp song song cùng rút cạn 1 lô
      const { productId, ingredientMap } = await makeStockedRecipeProduct({
        codePrefix: "RACE",
        recipeItems: [
          { code: "HU", name: "Hũ", unit: "hũ", perBatch: 63, lots: [{ date: "2026-12-01", quantity: 63, unitCost: 1000 }] },
        ],
      });
      const [r1, r2] = await Promise.all([
        request(app).post("/api/batches").set("Cookie", bepCookie).send({
          product_id: productId, cooked_date: "2026-12-20", initial_quantity: 63, ingredient_cost_source: "RECIPE",
        }),
        request(app).post("/api/batches").set("Cookie", bepCookie).send({
          product_id: productId, cooked_date: "2026-12-20", initial_quantity: 63, ingredient_cost_source: "RECIPE",
        }),
      ]);
      const statuses = [r1.status, r2.status].sort((a, b) => a - b);
      expect(statuses).toEqual([201, 409]);
      const failedCode = (r1.status === 409 ? r1.body : r2.body).code;
      expect(failedCode).toBe("BIZ-024");
      const remaining = await pool.query("SELECT remaining_quantity::float8 AS r FROM ingredient_receipts WHERE ingredient_id = $1", [ingredientMap.HU]);
      expect(remaining.rows[0].r).toBe(0);

      // Hướng 4: chưa đăng nhập 401; vote/sai chi nhánh 403 + AUTH_DENIED
      expect((await request(app).get("/api/ingredient-stock")).status).toBe(401);
      expect((await request(app).get("/api/recipes")).status).toBe(401);
      expect((await request(app).post("/api/batches").send({})).status).toBe(401);
      const cross = await request(app).post("/api/ingredient-receipts").set("Cookie", bepCookie).send({
        branch_id: blBranchId, ingredient_id: ingId, received_date: "2026-12-24", quantity_received: 1, unit_cost_vnd: 1000,
      });
      expect(cross.status).toBe(403);
      expect(cross.body.code).toBe("AUTH-002");
      const denied = await pool.query("SELECT COUNT(*)::int AS c FROM audit_logs WHERE action_type = $1", [AUDIT_ACTIONS.AUTH_DENIED]);
      expect(denied.rows[0].c).toBeGreaterThanOrEqual(5);
      const dupUsage = await request(app).post("/api/batches").set("Cookie", bepCookie).send({
        product_id: productId, cooked_date: "2026-12-20", initial_quantity: 63, ingredient_cost_source: "RECIPE",
        ingredient_usage: [{ ingredient_id: ingredientMap.HU, quantity: 63 }, { ingredient_id: ingredientMap.HU, quantity: 63 }],
      });
      expect(dupUsage.status).toBe(422);
      expect(dupUsage.body.code).toBe("BIZ-026");
      expect(Number(adminUserId)).toBeGreaterThan(0);
    });
  });
});
