import { expect, test } from "@playwright/test";

import { startE2eEnvironment } from "./e2e-harness.js";

const ADMIN_USERNAME = "admin@nhungcogai.local";
const ACCOUNTANT_USERNAME = "ketoan@nhungcogai.local";
const VALID_PASSWORD = process.env.SEED_DEFAULT_PASSWORD || "MatKhauDev@123";

let envHandle = null;
let baseUrl = "";

function todayVnYmd() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date());
}

function pastYmdOutsideCurrentMonth() {
  const today = todayVnYmd();
  const monthStartMs = Date.parse(`${today.slice(0, 7)}-01T00:00:00Z`);
  return new Date(monthStartMs - 5 * 86400000).toISOString().slice(0, 10);
}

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

test.describe("UC-31 Mức 2 · Nhập số dư đầu kỳ / bù trừ sổ quỹ (E2E SCR-12)", () => {
  test.describe.configure({ mode: "serial" });

  test.beforeAll(async () => {
    test.setTimeout(180000);
    envHandle = await startE2eEnvironment();
    baseUrl = envHandle.baseUrl;
  });

  test.afterAll(async () => {
    if (envHandle) await envHandle.stop();
  });

  test("Kế toán không thấy nút + Nhập số dư đầu kỳ trên /quy-chi-nhanh", async ({ page }) => {
    test.setTimeout(180000);
    await login(page, ACCOUNTANT_USERNAME);
    await page.goto(`${baseUrl}/quy-chi-nhanh`);
    await expect(page.getByRole("heading", { name: "Sổ quỹ & Nộp tiền thu hộ" })).toBeVisible({ timeout: 30000 });
    await expect(page.getByRole("button", { name: "+ Nhập số dư đầu kỳ" })).toHaveCount(0);
    await logout(page);
  });

  test("ADMIN nhập IN/OUT, chặn lý do trắng giữ dữ liệu, khóa nút chống bấm đúp, cảnh báo ngày ngoài khoảng lọc", async ({ page }) => {
    test.setTimeout(240000);
    await login(page, ADMIN_USERNAME);
    await page.goto(`${baseUrl}/quy-chi-nhanh`);
    await expect(page.getByRole("heading", { name: "Sổ quỹ & Nộp tiền thu hộ" })).toBeVisible({ timeout: 30000 });
    await page.waitForLoadState("networkidle");

    await page.getByRole("button", { name: "+ Nhập số dư đầu kỳ" }).click();
    const dialog = page.getByRole("dialog", { name: "Nhập số dư đầu kỳ" });
    await expect(dialog).toBeVisible();

    // 1. Chỉ nhập khoảng trắng ở lý do → 422 BIZ-010, giữ nguyên số tiền đã nhập
    await dialog.locator("#opening-balance-branch").selectOption({ label: "Sài Gòn" });
    await dialog.locator("#opening-balance-channel").selectOption("CASH");
    await dialog.locator("#opening-balance-direction").selectOption("IN");
    await dialog.locator("#opening-balance-amount").fill("500000");
    await dialog.locator("#opening-balance-occurred").fill(todayVnYmd());
    await dialog.locator("#opening-balance-note").fill("   ");
    await dialog.getByRole("button", { name: "Lưu số dư đầu kỳ" }).click();
    await expect(dialog.getByText(/BIZ-010/)).toBeVisible({ timeout: 10000 });
    await expect(dialog.locator("#opening-balance-amount")).toHaveValue("500000");
    await expect(dialog.locator("#opening-balance-channel")).toHaveValue("CASH");

    // 2. Nhập lý do hợp lệ + delay nhẹ POST để xác nhận nút bị khóa chống bấm đúp
    await dialog.locator("#opening-balance-note").fill("Số dư đầu kỳ tiền mặt E2E");
    await page.route("**/api/cashbook/opening-balances", async (route) => {
      await new Promise((r) => setTimeout(r, 500));
      await route.continue();
    });
    const submitBtn = dialog.getByRole("button", { name: "Lưu số dư đầu kỳ" });
    await submitBtn.click();
    await expect(dialog.getByRole("button", { name: "Đang lưu..." })).toBeDisabled({ timeout: 5000 });
    await expect(dialog).toHaveCount(0, { timeout: 30000 });
    await page.unroute("**/api/cashbook/opening-balances");

    await expect(page.getByRole("alert").filter({ hasText: "Đã ghi nhận số dư đầu kỳ / bù trừ sổ quỹ thành công." })).toBeVisible({ timeout: 15000 });
    await expect(page.getByText("+500.000 đ").first()).toBeVisible({ timeout: 15000 });

    // 3. Nhập OUT bù trừ 150.000 đ tiền mặt → số dư giảm còn 350.000 đ
    await page.getByRole("button", { name: "+ Nhập số dư đầu kỳ" }).click();
    const dialog2 = page.getByRole("dialog", { name: "Nhập số dư đầu kỳ" });
    await dialog2.locator("#opening-balance-branch").selectOption({ label: "Sài Gòn" });
    await dialog2.locator("#opening-balance-channel").selectOption("CASH");
    await dialog2.locator("#opening-balance-direction").selectOption("OUT");
    await dialog2.locator("#opening-balance-amount").fill("150000");
    await dialog2.locator("#opening-balance-occurred").fill(todayVnYmd());
    await dialog2.locator("#opening-balance-note").fill("Bù trừ gõ nhầm E2E");
    await dialog2.getByRole("button", { name: "Lưu số dư đầu kỳ" }).click();
    await expect(dialog2).toHaveCount(0, { timeout: 30000 });
    await expect(page.getByText("350.000 đ").first()).toBeVisible({ timeout: 15000 });

    // 4. Chọn ngày quá khứ ngoài khoảng Từ ngày – Đến ngày đang xem → hiện nhắc rõ
    await page.getByRole("button", { name: "+ Nhập số dư đầu kỳ" }).click();
    const dialog3 = page.getByRole("dialog", { name: "Nhập số dư đầu kỳ" });
    await dialog3.locator("#opening-balance-branch").selectOption({ label: "Sài Gòn" });
    await dialog3.locator("#opening-balance-channel").selectOption("CASH");
    await dialog3.locator("#opening-balance-direction").selectOption("IN");
    await dialog3.locator("#opening-balance-amount").fill("10000");
    await dialog3.locator("#opening-balance-occurred").fill(pastYmdOutsideCurrentMonth());
    await dialog3.locator("#opening-balance-note").fill("Điều chỉnh quá khứ E2E");
    await dialog3.getByRole("button", { name: "Lưu số dư đầu kỳ" }).click();
    await expect(dialog3).toHaveCount(0, { timeout: 30000 });
    await expect(
      page.getByRole("alert").filter({ hasText: "nằm ngoài khoảng Từ ngày – Đến ngày đang xem" }),
    ).toBeVisible({ timeout: 15000 });
  });
});
