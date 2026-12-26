import { expect, request as playwrightRequest, test } from "@playwright/test";

import { startE2eEnvironment } from "./e2e-harness.js";

const ADMIN_USERNAME = "admin@nhungcogai.local";
const BEP_USERNAME = "bep.sg@nhungcogai.local";
const KETOAN_USERNAME = "ketoan@nhungcogai.local";
const SALE_USERNAME = "sale.sg@nhungcogai.local";
const SHIPPER_USERNAME = "shipper.sg@nhungcogai.local";
const PASSWORD = process.env.SEED_DEFAULT_PASSWORD || "MatKhauDev@123";

let envHandle = null;
let baseUrl = "";
let adminCtx = null;
const created = { ingredientIds: [], productIds: [] };

async function apiLogin(ctx, username) {
  const res = await ctx.post("/api/auth/login", { data: { username, password: PASSWORD } });
  expect(res.status()).toBe(200);
}

async function createIngredient(ctx, code, name, unit) {
  const res = await ctx.post("/api/ingredients", { data: { code, name, unit } });
  expect(res.status()).toBe(201);
  const body = await res.json();
  created.ingredientIds.push(body.id);
  return Number(body.id);
}

async function createProduct(ctx, name) {
  const res = await ctx.post("/api/products", {
    data: { name, shelf_life_days: 9, expiring_soon_days: 2, unit_sale_price_vnd: 9000, unit_ref_cost_vnd: 4500 },
  });
  expect(res.status()).toBe(201);
  const body = await res.json();
  created.productIds.push(body.id);
  return Number(body.id);
}

async function addReceipt(ctx, ingredientId, date, quantity, unitCost, fundingSource = "EXTERNAL_OUT_OF_POCKET") {
  const res = await ctx.post("/api/ingredient-receipts", {
    data: {
      branch_id: 1, ingredient_id: ingredientId, received_date: date, quantity_received: quantity,
      unit_cost_vnd: unitCost, funding_source: fundingSource, payment_channel: "CASH",
    },
  });
  expect(res.status()).toBe(201);
  return res.json();
}

async function makeRecipeProduct(ctx, prefix, items) {
  const productId = await createProduct(ctx, `SP ${prefix} ${Date.now()}`);
  const ingredientIds = {};
  const recipeItems = [];
  for (const item of items) {
    const id = await createIngredient(ctx, `${prefix}_${item.code}_${Date.now() % 10000}`, `${item.name} ${prefix}`, item.unit);
    ingredientIds[item.code] = id;
    recipeItems.push({ ingredient_id: id, quantity_per_batch: item.perBatch });
    for (const lot of item.lots ?? []) {
      await addReceipt(ctx, id, lot.date, lot.quantity, lot.unitCost);
    }
  }
  const res = await ctx.post("/api/recipes", {
    data: { branch_id: 1, product_id: productId, name: `ĐM ${prefix} ${Date.now()}`, standard_output_quantity: 63, items: recipeItems },
  });
  expect(res.status()).toBe(201);
  return { productId, ingredientIds };
}

async function loginUi(page, username) {
  await page.goto(`${baseUrl}/login`);
  await page.locator("#login-username").fill(username);
  await page.locator("#login-password").fill(PASSWORD);
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"), { timeout: 30000 });
}

test.describe("Checklist v1.7 — Kho nguyên liệu & Định mức", () => {
  test.describe.configure({ mode: "serial" });

  test.beforeAll(async () => {
    test.setTimeout(180000);
    envHandle = await startE2eEnvironment();
    baseUrl = envHandle.baseUrl;
    adminCtx = await playwrightRequest.newContext({ baseURL: baseUrl });
    await apiLogin(adminCtx, ADMIN_USERNAME);
  });

  test.afterAll(async () => {
    if (adminCtx) await adminCtx.dispose();
    if (envHandle) await envHandle.stop();
  });

  test("FIFO 126 hũ trên giao diện SCR-03 + đối chiếu API không ghi thêm sổ quỹ", async ({ page }) => {
    test.setTimeout(180000);
    const { productId, ingredientIds } = await makeRecipeProduct(adminCtx, "E2EFIFO", [
      { code: "HU", name: "Hũ", unit: "hũ", perBatch: 63, lots: [{ date: "2026-12-01", quantity: 200, unitCost: 1000 }] },
      { code: "SUA", name: "Sữa tươi", unit: "hộp", perBatch: 2, lots: [
        { date: "2026-12-01", quantity: 3, unitCost: 10000 },
        { date: "2026-12-05", quantity: 5, unitCost: 12000 },
      ] },
      { code: "SD", name: "Sữa đặc", unit: "hộp", perBatch: 2, lots: [{ date: "2026-12-01", quantity: 10, unitCost: 10000 }] },
      { code: "NEP", name: "Nếp", unit: "kg", perBatch: 0.5, lots: [{ date: "2026-12-01", quantity: 2, unitCost: 40000 }] },
      { code: "DUONG", name: "Đường", unit: "kg", perBatch: 0.8, lots: [{ date: "2026-12-01", quantity: 5, unitCost: 20000 }] },
      { code: "MUOI", name: "Muối", unit: "kg", perBatch: 0.02, lots: [{ date: "2026-12-01", quantity: 1, unitCost: 50000 }] },
    ]);
    const beforeEntries = await adminCtx.get("/api/cashbook/entries?limit=100");
    const beforeCount = (await beforeEntries.json()).meta.total;

    await loginUi(page, BEP_USERNAME);
    await page.goto(`${baseUrl}/me-nau`);
    await expect(page.getByRole("heading", { name: "Ghi nhận Mẻ nấu & Nhập lô" })).toBeVisible();
    await page.locator("#batch-product-id").selectOption(String(productId));
    await page.locator("#batch-initial-quantity").fill("126");
    await page.locator("#batch-cost-source").selectOption("RECIPE");
    await expect(page.locator("#recipe-qty-" + ingredientIds.SUA)).toHaveValue("4");
    await expect(page.getByText(/tỷ lệ/).first()).toContainText("2");
    await page.getByRole("button", { name: "Lưu mẻ nấu & Nhập tủ" }).click();
    const success = page.locator('[role="alert"]').filter({ hasText: "Đã tạo lô" });
    await expect(success).toBeVisible({ timeout: 30000 });
    await expect(success).toContainText("2.238 đ/hộp");

    const batchesRes = await adminCtx.get(`/api/batches?product_id=${productId}&from=2026-12-01&to=2026-12-31`);
    expect(batchesRes.status()).toBe(200);
    const list = (await batchesRes.json()).data;
    expect(list).toHaveLength(1);
    expect(list[0].ingredient_cost_vnd).toBe(282000);
    const suaLines = list[0].ingredients.filter((x) => x.ingredient_id === ingredientIds.SUA);
    expect(suaLines.reduce((s, x) => s + x.total_cost_vnd, 0)).toBe(42000);
    expect(suaLines).toHaveLength(2);
    const afterEntries = await adminCtx.get("/api/cashbook/entries?limit=100");
    expect((await afterEntries.json()).meta.total).toBe(beforeCount);
  });

  test("Nhập kho BRANCH_FUND ghi đúng 1 dòng sổ quỹ OUT; EXTERNAL_OUT_OF_POCKET không trừ quỹ", async ({ page }) => {
    test.setTimeout(120000);
    const ingId = await createIngredient(adminCtx, `E2ECB_${Date.now() % 100000}`, "Nguyên liệu E2E CB", "kg");
    const before = (await (await adminCtx.get("/api/cashbook/entries?limit=100")).json()).meta.total;
    const fundRes = await adminCtx.post("/api/ingredient-receipts", {
      data: { branch_id: 1, ingredient_id: ingId, received_date: "2026-12-24", quantity_received: 2, unit_cost_vnd: 25000, funding_source: "BRANCH_FUND" },
    });
    expect(fundRes.status()).toBe(201);
    const afterFund = (await (await adminCtx.get("/api/cashbook/entries?limit=100")).json()).meta.total;
    expect(afterFund).toBe(before + 1);
    const extRes = await adminCtx.post("/api/ingredient-receipts", {
      data: { branch_id: 1, ingredient_id: ingId, received_date: "2026-12-24", quantity_received: 2, unit_cost_vnd: 25000, funding_source: "EXTERNAL_OUT_OF_POCKET" },
    });
    expect(extRes.status()).toBe(201);
    const afterExt = (await (await adminCtx.get("/api/cashbook/entries?limit=100")).json()).meta.total;
    expect(afterExt).toBe(afterFund);
    await loginUi(page, BEP_USERNAME);
    await page.goto(`${baseUrl}/kho-nguyen-lieu`);
    await expect(page.getByRole("heading", { name: "Kho nguyên liệu", exact: true })).toBeVisible();
  });

  test("Mẻ 64 hũ nhân tỷ lệ 64/63 và cộng đúng giá vốn vào UC-32 (SCR-09); thiếu tồn BIZ-024 rollback", async ({ page }) => {
    test.setTimeout(180000);
    const { productId } = await makeRecipeProduct(adminCtx, "E2EUC32", [
      { code: "HU", name: "Hũ", unit: "hũ", perBatch: 63, lots: [{ date: "2026-12-01", quantity: 100, unitCost: 1000 }] },
      { code: "SUA", name: "Sữa", unit: "hộp", perBatch: 2, lots: [{ date: "2026-12-01", quantity: 5, unitCost: 10000 }] },
    ]);
    const beforePnl = await adminCtx.get("/api/reports/pnl?from=2026-12-01&to=2026-12-31");
    expect(beforePnl.status()).toBe(200);
    const beforeCogs = (await beforePnl.json()).branches.SG.cogs_vnd;

    await loginUi(page, BEP_USERNAME);
    await page.goto(`${baseUrl}/me-nau`);
    await page.locator("#batch-product-id").selectOption(String(productId));
    await page.locator("#batch-initial-quantity").fill("64");
    await page.locator("#batch-cost-source").selectOption("RECIPE");
    await expect(page.getByText(/tỷ lệ/).first()).toBeVisible({ timeout: 30000 });
    await page.getByRole("button", { name: "Lưu mẻ nấu & Nhập tủ" }).click();
    await expect(page.locator('[role="alert"]').filter({ hasText: "Đã tạo lô" })).toBeVisible({ timeout: 30000 });

    const sale = await adminCtx.post("/api/orders/counter-sales", {
      data: { branch_id: 1, is_walk_in: true, payment_method: "CASH", amount_paid_vnd: 45000, items: [{ product_id: productId, paid_quantity: 5 }] },
    });
    expect(sale.status()).toBe(201);
    const afterPnl = await adminCtx.get("/api/reports/pnl?from=2026-12-01&to=2026-12-31");
    const afterCogs = (await afterPnl.json()).branches.SG.cogs_vnd;
    // 64 hũ: 64000 + 2.032*10000 = 84320; 5 hũ bán ra = 5 * round(84320/64) = 5 * 1318 = 6590
    expect(afterCogs - beforeCogs).toBe(6590);

    // Kiểm tra SCR-09 hiển thị giá vốn đã cộng qua tài khoản ADMIN
    await page.context().clearCookies();
    await loginUi(page, ADMIN_USERNAME);
    await page.goto(`${baseUrl}/bao-cao`);
    await expect(page.getByTestId("pnl-card-SG")).toBeVisible({ timeout: 30000 });
    await expect(page.getByTestId("pnl-card-SG")).toContainText(`${afterCogs.toLocaleString("vi-VN")} đ`);

    // Thiếu tồn: sản phẩm mới chỉ có 1 hộp sữa nhưng mẻ cần 2
    const shortProduct = await makeRecipeProduct(adminCtx, "E2ESHORT", [
      { code: "HU", name: "Hũ", unit: "hũ", perBatch: 63, lots: [{ date: "2026-12-01", quantity: 100, unitCost: 1000 }] },
      { code: "SUA", name: "Sữa", unit: "hộp", perBatch: 2, lots: [{ date: "2026-12-01", quantity: 1, unitCost: 10000 }] },
    ]);
    await page.context().clearCookies();
    await loginUi(page, BEP_USERNAME);
    await page.goto(`${baseUrl}/me-nau`);
    await page.locator("#batch-product-id").selectOption(String(shortProduct.productId));
    await page.locator("#batch-initial-quantity").fill("63");
    await page.locator("#batch-cost-source").selectOption("RECIPE");
    await expect(page.locator('[role="alert"]').filter({ hasText: "BIZ-024" })).toBeVisible({ timeout: 30000 });
    const beforeBatches = (await (await adminCtx.get(`/api/batches?product_id=${shortProduct.productId}&from=2026-12-01&to=2026-12-31`)).json()).meta.total;
    await page.getByRole("button", { name: "Lưu mẻ nấu & Nhập tủ" }).click();
    await expect(page.locator('[role="alert"]').filter({ hasText: "BIZ-024" }).first()).toBeVisible();
    const afterBatches = (await (await adminCtx.get(`/api/batches?product_id=${shortProduct.productId}&from=2026-12-01&to=2026-12-31`)).json()).meta.total;
    expect(afterBatches).toBe(beforeBatches);
  });

  test("Phân quyền trên PostgreSQL thật: BRANCH_OPS chặn sửa định mức, ACCOUNTANT chỉ SG, SALE/SHIPPER 403", async ({ page }) => {
    test.setTimeout(120000);
    for (const username of [BEP_USERNAME, KETOAN_USERNAME, SALE_USERNAME, SHIPPER_USERNAME]) {
      const ctx = await playwrightRequest.newContext({ baseURL: baseUrl });
      await apiLogin(ctx, username);
      if (username === BEP_USERNAME) {
        const res = await ctx.patch("/api/recipes/1", { data: { name: "Cố sửa" } });
        expect(res.status()).toBe(403);
        expect((await res.json()).code).toBe("AUTH-002");
      } else if (username === KETOAN_USERNAME) {
        const list = await ctx.get("/api/recipes");
        expect(list.status()).toBe(200);
        const rows = (await list.json()).data;
        expect(rows.every((r) => Number(r.branch_id) === 1)).toBe(true);
        const cross = await ctx.get("/api/recipes?branch_id=2");
        expect(cross.status()).toBe(403);
        expect((await cross.json()).code).toBe("AUTH-002");
      } else {
        const res = await ctx.get("/api/ingredients");
        expect(res.status()).toBe(403);
        expect((await res.json()).code).toBe("AUTH-002");
      }
      await ctx.dispose();
    }
    await loginUi(page, BEP_USERNAME);
    await page.goto(`${baseUrl}/dinh-muc-cong-thuc`);
    await expect(page.getByText("Chỉ Chủ shop (Admin) được tạo/sửa định mức")).toBeVisible({ timeout: 30000 });
    await expect(page.getByRole("button", { name: "+ Tạo định mức" })).toHaveCount(0);
    // Chéo chi nhánh: Bếp SG không được xem định mức Bảo Lộc
    const crossCtx = await playwrightRequest.newContext({ baseURL: baseUrl });
    await apiLogin(crossCtx, BEP_USERNAME);
    const crossRes = await crossCtx.get("/api/recipes?branch_id=2");
    expect(crossRes.status()).toBe(403);
    expect((await crossRes.json()).code).toBe("AUTH-002");
    await crossCtx.dispose();
  });
});
