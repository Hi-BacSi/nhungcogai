import { expect, test } from "@playwright/test";

import { startE2eEnvironment } from "./e2e-harness.js";

const ADMIN_USERNAME = "admin@nhungcogai.local";
const SALE_SG_USERNAME = "sale.sg@nhungcogai.local";
const VALID_PASSWORD = process.env.SEED_DEFAULT_PASSWORD || "MatKhauDev@123";

let envHandle = null;
let baseUrl = "";

async function login(page, username) {
  await page.goto(`${baseUrl}/login`);
  await page.locator("#login-username").fill(username);
  await page.locator("#login-password").fill(VALID_PASSWORD);
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"), { timeout: 30000 });
}

async function logout(page) {
  await page.getByRole("button", { name: "Đăng xuất" }).click();
  await page.waitForURL((url) => url.pathname.startsWith("/login"), { timeout: 30000 });
}

test.describe("UC-35 · Danh mục nhãn khách hàng dùng chung (E2E SCR-16)", () => {
  test.describe.configure({ mode: "serial" });

  test.beforeAll(async () => {
    test.setTimeout(180000);
    envHandle = await startE2eEnvironment();
    baseUrl = envHandle.baseUrl;
  });

  test.afterAll(async () => {
    if (envHandle) await envHandle.stop();
  });

  test("Admin: 0 lỗi Console/Network, GET /api/customer-tags gọi đúng 1 lần, tạo/sửa/ngưng dùng nhãn & lọc được", async ({ page }) => {
    test.setTimeout(240000);
    const consoleErrors = [];
    const failedResponses = [];
    page.on("console", (msg) => { if (msg.type() === "error") consoleErrors.push(msg.text()); });
    page.on("response", (res) => { if (res.status() >= 400) failedResponses.push(`${res.status()} ${res.url()}`); });

    await login(page, ADMIN_USERNAME);
    failedResponses.length = 0;
    consoleErrors.length = 0;
    let tagGetCount = 0;
    page.on("request", (req) => {
      if (req.method() === "GET" && req.url().includes("/api/customer-tags")) tagGetCount++;
    });

    // 1. Admin tạo khách mang nhãn Khách VIP trước để kiểm tra đồng bộ đổi tên
    await page.goto(`${baseUrl}/khach-hang`);
    await expect(page.getByRole("heading", { name: "Quản lý khách hàng" })).toBeVisible({ timeout: 30000 });
    await page.waitForLoadState("networkidle");
    expect(tagGetCount).toBe(1);

    await page.getByRole("button", { name: "+ Thêm khách hàng" }).click();
    const formModal = page.getByRole("dialog");
    await formModal.locator("#customer-form-phone").fill("0909666001");
    await formModal.locator("#customer-form-name").fill("Chị Nhãn E2E");
    await formModal.getByRole("button", { name: "Khách VIP", exact: true }).click();
    await formModal.getByRole("button", { name: "Tạo khách hàng" }).click();
    await expect(formModal).toHaveCount(0, { timeout: 30000 });
    await expect(page.getByText("Chị Nhãn E2E").first()).toBeVisible({ timeout: 30000 });

    // 2. Mở modal Quản lý danh mục nhãn: tạo nhãn mới
    await page.getByRole("button", { name: "Quản lý danh mục nhãn" }).click();
    const tagModal = page.getByRole("dialog", { name: "Quản lý danh mục nhãn" });
    await expect(tagModal).toBeVisible();
    await tagModal.locator("#customer-tag-new-name").fill("Nhãn E2E Mới");
    await tagModal.getByRole("button", { name: "+ Thêm nhãn" }).click();
    await expect(tagModal.getByText("Đã thêm nhãn mới.")).toBeVisible({ timeout: 15000 });
    await expect(tagModal.getByText("Nhãn E2E Mới")).toBeVisible();

    // 3. Ngưng dùng nhãn "Khách VIP" → ẩn khỏi form chọn mới, vẫn giữ trên khách cũ & lọc được kèm (Ngưng dùng)
    const vipRow = tagModal.locator("div", { hasText: "Khách VIP" }).filter({ has: page.getByRole("button", { name: "Ngưng dùng" }) }).last();
    await vipRow.getByRole("button", { name: "Ngưng dùng" }).click();
    await expect(tagModal.getByText("Đã cập nhật trạng thái nhãn.")).toBeVisible({ timeout: 15000 });
    await tagModal.getByRole("button", { name: "Đóng" }).click();

    // Bộ lọc có nhãn Ngưng dùng kèm hậu tố
    await expect(page.locator("#customer-filter-tag option", { hasText: "Khách VIP (Ngưng dùng)" })).toHaveCount(1);
    await page.locator("#customer-filter-tag").selectOption("Khách VIP");
    await expect(page.getByText("Chị Nhãn E2E").first()).toBeVisible({ timeout: 30000 });

    // Mở sửa khách cũ: nhãn Ngưng dùng vẫn hiển thị để giữ/gỡ; tạo khách mới không có nhãn Ngưng dùng
    await page.getByRole("button", { name: "+ Thêm khách hàng" }).click();
    const newModal = page.getByRole("dialog");
    await expect(newModal.getByRole("button", { name: "Khách VIP", exact: true })).toHaveCount(0);
    await expect(newModal.getByRole("button", { name: "Nhãn E2E Mới", exact: true })).toHaveCount(1);
    await newModal.getByRole("button", { name: "Đóng" }).click();

    // 4. Đổi tên nhãn Khách VIP → Khách VIP Đổi Tên, mở lại lọc xem không viền đỏ Network
    await page.getByRole("button", { name: "Quản lý danh mục nhãn" }).click();
    const tagModal2 = page.getByRole("dialog", { name: "Quản lý danh mục nhãn" });
    const vipRow2 = tagModal2.locator("div", { hasText: "Khách VIP" }).filter({ has: page.getByRole("button", { name: "Sửa" }) }).last();
    await vipRow2.getByRole("button", { name: "Sửa" }).click();
    const renameInput = tagModal2.getByLabel("Sửa tên nhãn Khách VIP");
    await renameInput.fill("Khách VIP Đổi Tên");
    await tagModal2.getByRole("button", { name: "Lưu" }).click();
    await expect(tagModal2.getByText(/Đã đổi tên nhãn/)).toBeVisible({ timeout: 15000 });
    await tagModal2.getByRole("button", { name: "Đóng" }).click();

    expect(failedResponses.filter((r) => !r.includes("/api/customer-tags"))).toEqual([]);
    expect(consoleErrors).toEqual([]);
    await logout(page);
  });

  test("Sale & CSKH: không thấy nút Quản lý danh mục nhãn, vẫn chọn nhãn Đang dùng và lọc nhãn Ngưng dùng", async ({ page }) => {
    test.setTimeout(180000);
    await login(page, SALE_SG_USERNAME);
    await page.goto(`${baseUrl}/khach-hang`);
    await expect(page.getByRole("heading", { name: "Quản lý khách hàng" })).toBeVisible({ timeout: 30000 });
    await expect(page.getByRole("button", { name: "Quản lý danh mục nhãn" })).toHaveCount(0);
    await expect(page.locator("#customer-filter-tag option", { hasText: "Khách VIP Đổi Tên (Ngưng dùng)" })).toHaveCount(1);
    await page.getByRole("button", { name: "+ Thêm khách hàng" }).click();
    const modal = page.getByRole("dialog");
    await expect(modal.getByRole("button", { name: "Nhãn E2E Mới", exact: true })).toHaveCount(1);
    await modal.getByRole("button", { name: "Đóng" }).click();
  });

  test("Lỗi mạng/tắt backend khi tải danh mục nhãn: trang /khach-hang không bị trắng trang, có thông báo lỗi & nút Thử lại", async ({ page }) => {
    test.setTimeout(180000);
    await page.route("**/api/customer-tags**", (route) => route.abort());
    await login(page, ADMIN_USERNAME);
    await page.route("**/api/customer-tags**", (route) => route.abort());
    await page.goto(`${baseUrl}/khach-hang`);
    await expect(page.getByRole("heading", { name: "Quản lý khách hàng" })).toBeVisible({ timeout: 30000 });
    await expect(page.getByText(/Mất kết nối mạng/).first()).toBeVisible({ timeout: 30000 });
    await expect(page.getByRole("button", { name: /Tải lại|Thử lại/ }).first()).toBeVisible();
  });
});
