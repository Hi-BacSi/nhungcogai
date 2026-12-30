import { execFileSync } from "node:child_process";

import { expect, request as playwrightRequest, test } from "@playwright/test";

import { startE2eEnvironment } from "./e2e-harness.js";

const ADMIN_USERNAME = "admin@nhungcogai.local";
const BEP_USERNAME = "bep.sg@nhungcogai.local";
const KETOAN_USERNAME = "ketoan@nhungcogai.local";
const PASSWORD = process.env.SEED_DEFAULT_PASSWORD || "MatKhauDev@123";

let envHandle = null;
let baseUrl = "";
let adminCtx = null;

function todayVnYmd() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date());
}

async function apiLogin(ctx, username) {
  const res = await ctx.post("/api/auth/login", { data: { username, password: PASSWORD } });
  expect(res.status()).toBe(200);
}

async function getCashBalance() {
  const res = await adminCtx.get("/api/cashbook/summary?branch_id=1");
  expect(res.status()).toBe(200);
  const body = await res.json();
  return Number(body.balances?.CASH ?? 0);
}

async function loginUi(page, username) {
  await page.goto(`${baseUrl}/login`);
  await page.locator("#login-username").fill(username);
  await page.locator("#login-password").fill(PASSWORD);
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"), { timeout: 30000 });
}

async function logoutUi(page) {
  await page.getByRole("button", { name: "Đăng xuất" }).click();
  await page.waitForURL((url) => url.pathname.startsWith("/login"), { timeout: 30000 });
}

test.describe("UC-38 Mức 2 · Sửa và xóa mềm phiếu nhập kho trong 60 phút (E2E SCR-19)", () => {
  test.describe.configure({ mode: "serial" });

  test.beforeAll(async () => {
    test.setTimeout(180000);
    envHandle = await startE2eEnvironment();
    baseUrl = envHandle.baseUrl;
    adminCtx = await playwrightRequest.newContext({ baseURL: baseUrl });
    await apiLogin(adminCtx, ADMIN_USERNAME);
    // Dựng dữ liệu tự dựng cho E2E (vì e2e-harness không nạp seed 004 nguyên liệu)
    expect((await adminCtx.post("/api/ingredients", { data: { code: "UC38_E2E_DUONG", name: "Đường E2E", unit: "kg" } })).status()).toBe(201);
    expect((await adminCtx.post("/api/ingredients", { data: { code: "UC38_E2E_MUOI", name: "Muối E2E", unit: "kg" } })).status()).toBe(201);
    const openBal = await adminCtx.post("/api/cashbook/opening-balances", {
      data: {
        branch_id: 1, payment_channel: "CASH", direction: "IN", amount_vnd: 1000000,
        occurred_at: todayVnYmd(), note: "Nạp quỹ đầu kỳ E2E UC-38",
      },
    });
    expect(openBal.status()).toBe(201);
  });

  test.afterAll(async () => {
    if (adminCtx) await adminCtx.dispose();
    if (envHandle) await envHandle.stop();
  });

  test("Kế toán không thấy cột Thao tác và nút Sửa / Xóa trên /kho-nguyen-lieu", async ({ page }) => {
    test.setTimeout(180000);
    await loginUi(page, KETOAN_USERNAME);
    await page.goto(`${baseUrl}/kho-nguyen-lieu`);
    await expect(page.getByRole("heading", { name: "Kho nguyên liệu", exact: true })).toBeVisible({ timeout: 30000 });
    await expect(page.getByRole("columnheader", { name: "Thao tác", exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Sửa", exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Xóa", exact: true })).toHaveCount(0);
    await logoutUi(page);
  });

  test("ADMIN nhập mới rồi Sửa và Xóa trong 60 phút: tồn kho và số dư quỹ cập nhật đúng", async ({ page }) => {
    test.setTimeout(180000);
    const cashBefore = await getCashBalance();

    await loginUi(page, ADMIN_USERNAME);
    await page.goto(`${baseUrl}/kho-nguyen-lieu`);
    await expect(page.getByRole("heading", { name: "Kho nguyên liệu", exact: true })).toBeVisible({ timeout: 30000 });
    await page.waitForLoadState("networkidle");

    await page.locator("#ing-branch").selectOption({ label: "Sài Gòn" });
    await page.locator("#ing-material").selectOption({ label: "Đường E2E (kg)" });
    await page.locator("#ing-received-date").fill(todayVnYmd());
    await page.locator("#ing-qty").fill("2");
    await page.locator("#ing-unit-cost").fill("25000");
    await page.locator("#ing-note").fill("Phiếu E2E ban đầu");
    await page.getByRole("button", { name: "Lưu phiếu nhập", exact: true }).click();
    await expect(page.locator('[role="alert"]').filter({ hasText: "Đã lưu phiếu nhập kho nguyên liệu thành công." })).toBeVisible({ timeout: 30000 });

    // Tính tay: 2 kg * 25.000 = 50.000 đ OUT -> quỹ còn cashBefore - 50.000
    expect(await getCashBalance()).toBe(cashBefore - 50000);
    const receiptRow = page.locator("tbody tr").filter({ hasText: "Phiếu E2E ban đầu" });
    await expect(receiptRow).toHaveCount(1);
    await expect(receiptRow.getByRole("cell", { name: "2", exact: true }).first()).toBeVisible();

    // Sửa trong 60 phút: SL 2 -> 5 kg (+75.000 đ OUT), ghi chú mới
    await receiptRow.getByRole("button", { name: "Sửa", exact: true }).click();
    const editDialog = page.getByRole("dialog", { name: "Sửa phiếu nhập kho" });
    await expect(editDialog).toBeVisible();
    await editDialog.locator("#edit-ing-receipt-qty").fill("5");
    await editDialog.locator("#edit-ing-receipt-note").fill("Phiếu E2E đã sửa");
    await editDialog.getByRole("button", { name: "Lưu thay đổi", exact: true }).click();
    await expect(editDialog).toHaveCount(0, { timeout: 30000 });
    await expect(page.locator('[role="alert"]').filter({ hasText: "Đã cập nhật phiếu nhập kho." })).toBeVisible({ timeout: 15000 });
    expect(await getCashBalance()).toBe(cashBefore - 125000);

    const editedRow = page.locator("tbody tr").filter({ hasText: "Phiếu E2E đã sửa" });
    await expect(editedRow).toHaveCount(1);
    await expect(editedRow.getByRole("cell", { name: "5", exact: true }).first()).toBeVisible();

    // Xóa qua hộp thoại xác nhận trong 60 phút → hoàn quỹ +125.000 đ về đúng cashBefore
    await editedRow.getByRole("button", { name: "Xóa", exact: true }).click();
    const delDialog = page.getByRole("dialog", { name: "Xóa phiếu nhập kho" });
    await expect(delDialog).toBeVisible();
    await delDialog.getByRole("button", { name: "Xác nhận xóa", exact: true }).click();
    await expect(delDialog).toHaveCount(0, { timeout: 30000 });
    await expect(page.locator('[role="alert"]').filter({ hasText: "Đã xóa phiếu nhập kho" })).toBeVisible({ timeout: 15000 });
    await expect(page.locator("tbody tr").filter({ hasText: "Phiếu E2E đã sửa" })).toHaveCount(0);
    expect(await getCashBalance()).toBe(cashBefore);
    await logoutUi(page);
  });

  test("BRANCH_OPS nhập mới rồi Sửa và Xóa trong 60 phút", async ({ page }) => {
    test.setTimeout(180000);
    await loginUi(page, BEP_USERNAME);
    await page.goto(`${baseUrl}/kho-nguyen-lieu`);
    await expect(page.getByRole("heading", { name: "Kho nguyên liệu", exact: true })).toBeVisible({ timeout: 30000 });
    await page.waitForLoadState("networkidle");

    await page.locator("#ing-material").selectOption({ label: "Đường E2E (kg)" });
    await page.locator("#ing-received-date").fill(todayVnYmd());
    await page.locator("#ing-qty").fill("1");
    await page.locator("#ing-unit-cost").fill("20000");
    await page.locator("#ing-note").fill("Phiếu E2E Bếp");
    await page.getByRole("button", { name: "Lưu phiếu nhập", exact: true }).click();
    const row = page.locator("tbody tr").filter({ hasText: "Phiếu E2E Bếp" });
    await expect(row).toHaveCount(1, { timeout: 30000 });

    await row.getByRole("button", { name: "Sửa", exact: true }).click();
    const editDialog = page.getByRole("dialog", { name: "Sửa phiếu nhập kho" });
    await editDialog.locator("#edit-ing-receipt-note").fill("Phiếu E2E Bếp đã sửa");
    await editDialog.getByRole("button", { name: "Lưu thay đổi", exact: true }).click();
    await expect(editDialog).toHaveCount(0, { timeout: 30000 });

    const editedRow = page.locator("tbody tr").filter({ hasText: "Phiếu E2E Bếp đã sửa" });
    await expect(editedRow).toHaveCount(1);
    await editedRow.getByRole("button", { name: "Xóa", exact: true }).click();
    await page.getByRole("dialog", { name: "Xóa phiếu nhập kho" }).getByRole("button", { name: "Xác nhận xóa", exact: true }).click();
    await expect(editedRow).toHaveCount(0, { timeout: 30000 });
    await logoutUi(page);
  });

  test("Quá 60 phút: khóa nút Xóa và chốt các trường số liệu, chỉ sửa Ghi chú", async ({ page }) => {
    test.setTimeout(180000);
    await loginUi(page, ADMIN_USERNAME);
    await page.goto(`${baseUrl}/kho-nguyen-lieu`);
    await expect(page.getByRole("heading", { name: "Kho nguyên liệu", exact: true })).toBeVisible({ timeout: 30000 });
    await page.waitForLoadState("networkidle");

    await page.locator("#ing-branch").selectOption({ label: "Sài Gòn" });
    await page.locator("#ing-material").selectOption({ label: "Muối E2E (kg)" });
    await page.locator("#ing-received-date").fill(todayVnYmd());
    await page.locator("#ing-qty").fill("1");
    await page.locator("#ing-unit-cost").fill("50000");
    await page.locator("#ing-note").fill("Phiếu quá 60 phút");
    await page.getByRole("button", { name: "Lưu phiếu nhập", exact: true }).click();
    await expect(page.locator('[role="alert"]').filter({ hasText: "Đã lưu phiếu nhập kho nguyên liệu thành công." })).toBeVisible({ timeout: 30000 });

    execFileSync("docker", [
      "exec", "ncg-pg16-e2e", "psql", "-U", "ncg_e2e", "-d", "ncg_e2e", "-c",
      "UPDATE ingredient_receipts SET created_at = NOW() - INTERVAL '65 minutes' WHERE note = 'Phiếu quá 60 phút'",
    ], { stdio: "ignore" });

    await page.getByRole("button", { name: "Tải lại", exact: true }).click();
    const oldRow = page.locator("tbody tr").filter({ hasText: "Phiếu quá 60 phút" });
    await expect(oldRow).toHaveCount(1);
    await expect(oldRow.getByText("Quá 60 phút — chỉ sửa Ghi chú")).toBeVisible();
    await expect(oldRow.getByRole("button", { name: "Xóa", exact: true })).toBeDisabled();

    await oldRow.getByRole("button", { name: "Sửa", exact: true }).click();
    const editDialog = page.getByRole("dialog", { name: "Sửa phiếu nhập kho" });
    await expect(editDialog).toBeVisible();
    await expect(editDialog.getByText("Quá 60 phút — chỉ sửa Ghi chú")).toBeVisible();
    await expect(editDialog.locator("#edit-ing-receipt-ing")).toBeDisabled();
    await expect(editDialog.locator("#edit-ing-receipt-date")).toBeDisabled();
    await expect(editDialog.locator("#edit-ing-receipt-qty")).toBeDisabled();
    await expect(editDialog.locator("#edit-ing-receipt-cost")).toBeDisabled();
    await expect(editDialog.locator("#edit-ing-receipt-funding")).toBeDisabled();
    await expect(editDialog.locator("#edit-ing-receipt-channel")).toBeDisabled();
    await expect(editDialog.locator("#edit-ing-receipt-note")).toBeEnabled();
    await editDialog.locator("#edit-ing-receipt-note").fill("Ghi chú đã cập nhật sau 60 phút");
    await editDialog.getByRole("button", { name: "Lưu thay đổi", exact: true }).click();
    await expect(editDialog).toHaveCount(0, { timeout: 30000 });
    await expect(page.locator('[role="alert"]').filter({ hasText: "Đã cập nhật ghi chú phiếu nhập kho." })).toBeVisible({ timeout: 15000 });
    await expect(page.locator("tbody tr").filter({ hasText: "Ghi chú đã cập nhật sau 60 phút" })).toHaveCount(1);
  });
});
