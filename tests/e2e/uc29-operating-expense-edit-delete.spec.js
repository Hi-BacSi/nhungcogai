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

test.describe("UC-29 Mức 2 · ADMIN sửa và xóa mềm phiếu chi vận hành (E2E SCR-13)", () => {
  test.describe.configure({ mode: "serial" });

  test.beforeAll(async () => {
    test.setTimeout(180000);
    envHandle = await startE2eEnvironment();
    baseUrl = envHandle.baseUrl;
    adminCtx = await playwrightRequest.newContext({ baseURL: baseUrl });
    await apiLogin(adminCtx, ADMIN_USERNAME);
    const openBal = await adminCtx.post("/api/cashbook/opening-balances", {
      data: {
        branch_id: 1,
        payment_channel: "CASH",
        direction: "IN",
        amount_vnd: 1000000,
        occurred_at: todayVnYmd(),
        note: "Nạp quỹ đầu kỳ E2E UC-29",
      },
    });
    expect(openBal.status()).toBe(201);
  });

  test.afterAll(async () => {
    if (adminCtx) await adminCtx.dispose();
    if (envHandle) await envHandle.stop();
  });

  test("Kế toán và Vận hành chi nhánh không thấy nút Sửa / Xóa trên /chi-phi", async ({ page }) => {
    test.setTimeout(180000);
    for (const username of [KETOAN_USERNAME, BEP_USERNAME]) {
      await loginUi(page, username);
      await page.goto(`${baseUrl}/chi-phi`);
      await expect(
        page.getByRole("heading", { name: "Chi phí Vận hành chi nhánh", exact: true }),
      ).toBeVisible({ timeout: 30000 });
      await expect(page.getByRole("button", { name: "Sửa", exact: true })).toHaveCount(0);
      await expect(page.getByRole("button", { name: "Xóa", exact: true })).toHaveCount(0);
      await logoutUi(page);
    }
  });

  test("ADMIN sửa PENDING, duyệt, sửa APPROVED gặp BIZ-015 giữ dữ liệu, sửa & xóa thành công, kiểm sổ quỹ", async ({ page }) => {
    test.setTimeout(180000);
    const cashBefore = await getCashBalance();

    await loginUi(page, ADMIN_USERNAME);
    await page.goto(`${baseUrl}/chi-phi`);
    await expect(
      page.getByRole("heading", { name: "Chi phí Vận hành chi nhánh", exact: true }),
    ).toBeVisible({ timeout: 30000 });
    await page.waitForLoadState("networkidle");

    // Tạo phiếu PENDING_APPROVAL 150.000 đ BRANCH_FUND CASH
    await page.getByRole("button", { name: "+ Tạo phiếu chi", exact: true }).first().click();
    await page.locator("#expense-branch").selectOption({ label: "Sài Gòn" });
    await page.locator("#expense-category").selectOption({ label: "Tiền xăng tự đi ship" });
    await page.locator("#expense-date").fill(todayVnYmd());
    await page.locator("#expense-amount").fill("150000");
    await page.locator("#expense-note").fill("Phiếu E2E UC-29 ban đầu");
    await page.getByRole("button", { name: "Lưu phiếu (Chờ duyệt)", exact: true }).click();
    await expect(
      page.locator('[role="alert"]').filter({ hasText: "Đã tạo phiếu chi vận hành ở trạng thái Chờ duyệt." }),
    ).toBeVisible({ timeout: 30000 });

    // Sửa phiếu PENDING 150.000 → 120.000
    const pendingRow = page.locator("tbody tr").filter({ hasText: "Phiếu E2E UC-29 ban đầu" });
    await expect(pendingRow).toHaveCount(1);
    await pendingRow.getByRole("button", { name: "Sửa", exact: true }).click();
    const editDialog = page.getByRole("dialog", { name: "Sửa phiếu chi vận hành" });
    await expect(editDialog).toBeVisible();
    await editDialog.locator("#edit-oe-amount").fill("120000");
    await editDialog.locator("#edit-oe-note").fill("Phiếu E2E UC-29 chờ đã sửa");
    await editDialog.getByRole("button", { name: "Lưu thay đổi", exact: true }).click();
    await expect(editDialog).toHaveCount(0, { timeout: 30000 });
    expect(await getCashBalance()).toBe(cashBefore);

    // Duyệt phiếu 120.000 đ → quỹ giảm 120.000 đ (cashBefore - 120.000)
    const editedPendingRow = page.locator("tbody tr").filter({ hasText: "Phiếu E2E UC-29 chờ đã sửa" });
    await expect(editedPendingRow).toHaveCount(1);
    await editedPendingRow.getByRole("button", { name: "Duyệt", exact: true }).click();
    await page
      .getByRole("dialog", { name: "Duyệt phiếu chi vận hành" })
      .getByRole("button", { name: "Duyệt", exact: true })
      .click();
    await expect(
      page.locator('[role="alert"]').filter({ hasText: "Đã duyệt phiếu chi vận hành thành công." }),
    ).toBeVisible({ timeout: 30000 });
    expect(await getCashBalance()).toBe(cashBefore - 120000);

    // Sửa phiếu APPROVED nhập số tiền 500.000 (vượt quỹ còn ~880.000? Không — dùng 5.000.000 để chắc chắn BIZ-015)
    const approvedRow = page.locator("tbody tr").filter({ hasText: "Phiếu E2E UC-29 chờ đã sửa" });
    await expect(approvedRow.getByText("Đã duyệt", { exact: true })).toBeVisible();
    await approvedRow.getByRole("button", { name: "Sửa", exact: true }).click();
    const approvedEditDialog = page.getByRole("dialog", { name: "Sửa phiếu chi vận hành" });
    await expect(approvedEditDialog).toBeVisible();
    await expect(
      approvedEditDialog.getByText("Phiếu đã duyệt dùng Quỹ chi nhánh: lưu sẽ tự ghi bút toán bù trừ"),
    ).toBeVisible();
    await approvedEditDialog.locator("#edit-oe-amount").fill("5000000");
    await approvedEditDialog.getByRole("button", { name: "Lưu thay đổi", exact: true }).click();
    await expect(approvedEditDialog.locator('[role="alert"]').filter({ hasText: "BIZ-015" })).toBeVisible({
      timeout: 15000,
    });
    // Dữ liệu form phải giữ nguyên sau lỗi BIZ-015
    await expect(approvedEditDialog.locator("#edit-oe-amount")).toHaveValue("5000000");
    expect(await getCashBalance()).toBe(cashBefore - 120000);

    // Sửa lại số tiền hợp lệ 200.000 đ → OUT thêm 80.000 → quỹ cashBefore - 200.000
    await approvedEditDialog.locator("#edit-oe-amount").fill("200000");
    await approvedEditDialog.getByRole("button", { name: "Lưu thay đổi", exact: true }).click();
    await expect(approvedEditDialog).toHaveCount(0, { timeout: 30000 });
    expect(await getCashBalance()).toBe(cashBefore - 200000);

    // Xóa mềm phiếu APPROVED → hoàn quỹ IN 200.000 → quỹ về cashBefore
    const finalRow = page.locator("tbody tr").filter({ hasText: "Phiếu E2E UC-29 chờ đã sửa" });
    await finalRow.getByRole("button", { name: "Xóa", exact: true }).click();
    const delDialog = page.getByRole("dialog", { name: "Xóa mềm phiếu chi vận hành" });
    await expect(delDialog).toBeVisible();
    await expect(delDialog.getByText("hoàn quỹ IN về đúng kênh tiền")).toBeVisible();
    await delDialog.getByRole("button", { name: "Xóa phiếu", exact: true }).click();
    await expect(delDialog).toHaveCount(0, { timeout: 30000 });
    await expect(
      page.locator('[role="alert"]').filter({ hasText: "Đã xóa mềm phiếu chi vận hành." }),
    ).toBeVisible({ timeout: 15000 });
    await expect(page.locator("tbody tr").filter({ hasText: "Phiếu E2E UC-29 chờ đã sửa" })).toHaveCount(0);
    expect(await getCashBalance()).toBe(cashBefore);

    // Qua /quy-chi-nhanh lọc nguồn OPERATING_EXPENSE_REVERSAL thấy các dòng bù trừ
    await page.goto(`${baseUrl}/quy-chi-nhanh`);
    await expect(page.getByRole("heading", { name: "Sổ quỹ & Nộp tiền thu hộ", exact: true })).toBeVisible({
      timeout: 30000,
    });
    await page.locator("#cashbook-source-filter").selectOption("OPERATING_EXPENSE_REVERSAL");
    await expect(
      page.locator("tbody tr").filter({ hasText: "Bù trừ phiếu chi vận hành" }).first(),
    ).toBeVisible({ timeout: 30000 });
    await logoutUi(page);
  });
});
