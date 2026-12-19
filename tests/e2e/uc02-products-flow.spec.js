import { expect, test } from "@playwright/test";

import { startE2eEnvironment } from "./e2e-harness.js";

const ADMIN_USERNAME = "admin@nhungcogai.local";
const SALE_USERNAME = "sale.sg@nhungcogai.local";
const VALID_PASSWORD = process.env.SEED_DEFAULT_PASSWORD || "MatKhauDev@123";

let envHandle = null;
let baseUrl = "";

test.describe("Checklist lát dọc UC-02 Quản lý Sản phẩm & Combo", () => {
  test.describe.configure({ mode: "serial" });

  test.beforeAll(async () => {
    test.setTimeout(120000);
    envHandle = await startE2eEnvironment();
    baseUrl = envHandle.baseUrl;
  });

  test.afterAll(async () => {
    if (envHandle) {
      await envHandle.stop();
    }
  });

  test("Admin tạo sản phẩm, tạo combo, sửa giá và chuyển Ngưng bán", async ({ page }) => {
    const uniqueName = `Sữa chua E2E ${Date.now()}`;

    await page.goto(`${baseUrl}/login`);
    await page.locator("#login-username").fill(ADMIN_USERNAME);
    await page.locator("#login-password").fill(VALID_PASSWORD);
    await page.getByRole("button", { name: "Đăng nhập" }).click();

    await page.getByRole("link", { name: "Sản phẩm & Combo" }).click();
    await expect(page).toHaveURL(/\/san-pham$/);
    await expect(
      page.getByRole("heading", { name: "Danh mục Sản phẩm & Combo" }),
    ).toBeVisible();
    await expect(page.getByRole("columnheader", { name: "Giá vốn" })).toBeVisible();

    // Tạo sản phẩm mới
    await page.getByRole("button", { name: "+ Thêm sản phẩm" }).first().click();
    await page.locator("#product-name").fill(uniqueName);
    await page.locator("#product-shelf-life").fill("9");
    await page.locator("#product-sale-price").fill("9500");
    await page.locator("#product-ref-cost").fill("4800");
    await page.getByRole("button", { name: "Lưu cấu hình" }).click();

    const productRow = page
      .locator("table")
      .first()
      .locator("tbody tr", { hasText: uniqueName });
    await expect(productRow).toBeVisible();
    await expect(productRow).toContainText("9.500 đ");
    await expect(productRow).toContainText("4.800 đ");

    // Tạo combo cho sản phẩm
    await page.getByRole("button", { name: "+ Thêm Combo" }).click();
    await page.locator("#combo-product-id").selectOption({ label: uniqueName });
    await page.locator("#combo-name").fill(`Combo E2E ${Date.now()}`);
    await page.locator("#combo-paid-quantity").fill("5");
    await page.locator("#combo-price").fill("45000");
    await page.locator("#combo-bonus-quantity").fill("0");
    await page.getByRole("button", { name: "Lưu cấu hình" }).click();
    await expect(page.locator("table").last()).toContainText(uniqueName);

    // Sửa giá sản phẩm
    await productRow.getByRole("button", { name: "Sửa" }).click();
    await page.locator("#product-sale-price").fill("10500");
    await page.getByRole("button", { name: "Lưu cấu hình" }).click();
    await expect(productRow).toContainText("10.500 đ");

    // Chuyển sang Ngưng bán
    await productRow.getByRole("button", { name: "Ngưng bán" }).click();
    await expect(productRow).toContainText("Ngưng bán");
    await expect(productRow.getByRole("button", { name: "Mở bán lại" })).toBeVisible();
  });

  test("Sale & CSKH chỉ xem giá bán, ẩn cột Giá vốn và mọi nút thao tác", async ({ page }) => {
    await page.goto(`${baseUrl}/login`);
    await page.locator("#login-username").fill(SALE_USERNAME);
    await page.locator("#login-password").fill(VALID_PASSWORD);
    await page.getByRole("button", { name: "Đăng nhập" }).click();
    await expect(page).toHaveURL(/\/don-hang$/);

    await page.goto(`${baseUrl}/san-pham`);
    await expect(
      page.getByRole("heading", { name: "Danh mục Sản phẩm & Combo" }),
    ).toBeVisible();
    const productTable = page.locator("table").first();
    await expect(productTable.getByRole("columnheader", { name: "Giá bán" })).toBeVisible();
    await expect(productTable.locator("tbody tr").first()).toBeVisible();
    await expect(productTable.getByRole("columnheader", { name: "Giá vốn" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "+ Thêm sản phẩm" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "+ Thêm Combo" })).toHaveCount(0);
    await expect(productTable.getByRole("button", { name: "Sửa" })).toHaveCount(0);
    await expect(productTable.getByRole("button", { name: "Ngưng bán" })).toHaveCount(0);
  });

  test("Admin bỏ trống trường bắt buộc trên form Thêm sản phẩm: modal giữ nguyên và báo lỗi VAL-001", async ({ page }) => {
    await page.goto(`${baseUrl}/login`);
    await page.locator("#login-username").fill(ADMIN_USERNAME);
    await page.locator("#login-password").fill(VALID_PASSWORD);
    await page.getByRole("button", { name: "Đăng nhập" }).click();
    await expect(page).toHaveURL(/\/don-hang$/);

    await page.goto(`${baseUrl}/san-pham`);
    await expect(page.getByRole("heading", { name: "Danh mục Sản phẩm & Combo" })).toBeVisible();

    await page.getByRole("button", { name: "+ Thêm sản phẩm" }).first().click();
    const dialog = page.locator('[role="dialog"]');
    await expect(dialog).toBeVisible();

    await dialog.getByRole("button", { name: "Lưu cấu hình" }).click();

    await expect(dialog).toBeVisible();
    await expect(dialog.locator('[role="alert"]').filter({ hasText: "VAL-001" })).toBeVisible();
    await dialog.getByRole("button", { name: "Hủy" }).click();
    await expect(dialog).toBeHidden();
  });

  test("Kiểm thử tiêu cực HTTP trên PostgreSQL thật: tạo trùng, trùng combo, chuỗi 500 ký tự, SALE xin fields giá vốn", async ({ page }) => {
    await page.goto(`${baseUrl}/login`);
    await page.locator("#login-username").fill(ADMIN_USERNAME);
    await page.locator("#login-password").fill(VALID_PASSWORD);
    await page.getByRole("button", { name: "Đăng nhập" }).click();
    await expect(page).toHaveURL(/\/don-hang$/);

    const uniqueName = `Sữa chua trùng E2E ${Date.now()}`;
    const productPayload = {
      name: uniqueName,
      shelf_life_days: 9,
      unit_sale_price_vnd: 9000,
      unit_ref_cost_vnd: 4500,
    };

    // Gửi cùng 1 yêu cầu tạo sản phẩm 2 lần liên tiếp
    const first = await page.request.post(`${baseUrl}/api/products`, { data: productPayload });
    expect(first.status()).toBe(201);
    const created = await first.json();

    const second = await page.request.post(`${baseUrl}/api/products`, { data: productPayload });
    expect(second.status()).toBe(409);
    expect((await second.json()).code).toBe("BIZ-001");

    // Đọc lại từ PostgreSQL thật: chỉ có đúng 1 bản ghi
    const list = await page.request.get(
      `${baseUrl}/api/products?q=${encodeURIComponent(uniqueName)}`,
    );
    expect(list.status()).toBe(200);
    expect((await list.json()).data).toHaveLength(1);

    // Gửi cùng 1 yêu cầu tạo combo 2 lần liên tiếp
    const comboPayload = {
      name: "Combo trùng E2E",
      paid_quantity: 10,
      bonus_quantity: 1,
      combo_price_vnd: 90000,
    };
    const combo1 = await page.request.post(`${baseUrl}/api/products/${created.id}/combos`, {
      data: comboPayload,
    });
    expect(combo1.status()).toBe(201);

    const combo2 = await page.request.post(`${baseUrl}/api/products/${created.id}/combos`, {
      data: comboPayload,
    });
    expect(combo2.status()).toBe(409);
    expect((await combo2.json()).code).toBe("BIZ-001");

    const comboSameThreshold = await page.request.post(
      `${baseUrl}/api/products/${created.id}/combos`,
      {
        data: {
          name: "Combo khác tên cùng mốc",
          paid_quantity: 10,
          bonus_quantity: 0,
          combo_price_vnd: 90000,
        },
      },
    );
    expect(comboSameThreshold.status()).toBe(409);
    expect((await comboSameThreshold.json()).code).toBe("BIZ-001");

    // Chuỗi 500 ký tự và chữ vào ô số
    const longName = await page.request.post(`${baseUrl}/api/products`, {
      data: { ...productPayload, name: "A".repeat(500) },
    });
    expect(longName.status()).toBe(400);
    expect((await longName.json()).code).toBe("VAL-001");

    const badType = await page.request.post(`${baseUrl}/api/products`, {
      data: { ...productPayload, name: `SP chữ ${Date.now()}`, unit_sale_price_vnd: "abc" },
    });
    expect(badType.status()).toBe(400);
    expect((await badType.json()).code).toBe("VAL-001");

    // SALE_CSKH xin fields có giá vốn và thử sort theo giá vốn
    await page.context().clearCookies();
    await page.goto(`${baseUrl}/login`);
    await page.locator("#login-username").fill(SALE_USERNAME);
    await page.locator("#login-password").fill(VALID_PASSWORD);
    await page.getByRole("button", { name: "Đăng nhập" }).click();
    await expect(page).toHaveURL(/\/don-hang$/);

    const saleFields = await page.request.get(
      `${baseUrl}/api/products?fields=id,name,unit_ref_cost_vnd`,
    );
    expect(saleFields.status()).toBe(200);
    const saleData = (await saleFields.json()).data;
    expect(saleData.length).toBeGreaterThan(0);
    expect(saleData[0]).not.toHaveProperty("unit_ref_cost_vnd");

    const saleSort = await page.request.get(
      `${baseUrl}/api/products?sort=unit_ref_cost_vnd:desc`,
    );
    expect(saleSort.status()).toBe(403);
    expect((await saleSort.json()).code).toBe("AUTH-002");
  });
});
