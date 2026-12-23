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

test.describe("Checklist UC-33 — Quản trị tài khoản nhân sự (E2E)", () => {
  test.describe.configure({ mode: "serial" });

  test.beforeAll(async () => {
    test.setTimeout(180000);
    envHandle = await startE2eEnvironment();
    baseUrl = envHandle.baseUrl;
  });

  test.afterAll(async () => {
    if (envHandle) {
      await envHandle.stop();
    }
  });

  test("ADMIN vào nhóm Hệ thống, tạo/sửa/đặt lại mật khẩu/khóa nhân sự; SALE không thấy menu và bị chặn AUTH-002", async ({
    page,
  }) => {
    test.setTimeout(240000);

    // 1. ADMIN đăng nhập, thấy nhóm Hệ thống và mở SCR-18 /tai-khoan
    await login(page, ADMIN_USERNAME);
    await page.goto(`${baseUrl}/tai-khoan`);
    await expect(page.getByRole("heading", { name: /Tài khoản nhân sự/ })).toBeVisible({
      timeout: 30000,
    });

    // 2. Tạo tài khoản kiêm BRANCH_OPS (SG) + SHIPPER (SG) — TC-16
    await page.getByRole("button", { name: "+ Tạo tài khoản" }).first().click();
    const modal = page.getByRole("dialog");
    await expect(modal).toBeVisible();
    await modal.locator("#user-form-full-name").fill("E2E Nhân Sự Kiêm Nhiệm");
    await modal.locator("#user-form-username").fill("e2e.uc33@nhungcogai.local");
    await modal.locator("#user-form-phone").fill("0902999333");
    await modal.locator("#user-form-password").fill("MatKhauE2E@123");

    // Chọn Vận hành chi nhánh (Sài Gòn) và Giao hàng (Sài Gòn)
    await modal.getByText("Vận hành chi nhánh (Bếp & Kho)").click();
    await modal
      .locator("label", { hasText: "Sài Gòn" })
      .locator('input[name="branch-BRANCH_OPS"]')
      .first()
      .check();
    await modal.getByText("Giao hàng (Shipper nội bộ)").click();
    await modal.locator("#scope-SHIPPER").selectOption("BRANCH");
    await modal
      .locator("label", { hasText: "Sài Gòn" })
      .locator('input[name="branch-SHIPPER"]')
      .first()
      .check();

    await modal.getByRole("button", { name: "Lưu tài khoản" }).click();
    await expect(modal).toHaveCount(0, { timeout: 30000 });
    await expect(page.getByText("Đã tạo tài khoản nhân sự.")).toBeVisible({ timeout: 15000 });

    // Lọc để tìm tài khoản vừa tạo
    await page.locator("#user-filter-q").fill("e2e.uc33@nhungcogai.local");
    await page.getByRole("button", { name: "Tìm kiếm", exact: true }).click();
    await expect(page.getByText("E2E Nhân Sự Kiêm Nhiệm").first()).toBeVisible({ timeout: 15000 });

    // 3. Sửa họ tên
    await page.getByRole("button", { name: "Sửa", exact: true }).first().click();
    const editModal = page.getByRole("dialog");
    await editModal.locator("#user-form-full-name").fill("E2E Nhân Sự Đã Sửa");
    await editModal.getByRole("button", { name: "Lưu thay đổi" }).click();
    await expect(editModal).toHaveCount(0, { timeout: 30000 });
    await expect(page.getByText("E2E Nhân Sự Đã Sửa").first()).toBeVisible({ timeout: 15000 });

    // 4. Đặt lại mật khẩu
    await page.getByRole("button", { name: "Đặt lại MK", exact: true }).first().click();
    const resetModal = page.getByRole("dialog");
    await resetModal.locator("#reset-password-input").fill("MatKhauE2E@999");
    await resetModal.getByRole("button", { name: "Xác nhận đặt lại" }).click();
    await expect(resetModal).toHaveCount(0, { timeout: 30000 });
    await expect(page.getByText(/Đã đặt lại mật khẩu/)).toBeVisible({ timeout: 15000 });

    // 5. Khóa tài khoản
    await page.getByRole("button", { name: "Khóa", exact: true }).first().click();
    const confirmModal = page.getByRole("dialog");
    await confirmModal.getByRole("button", { name: "Khóa tài khoản" }).click();
    await expect(confirmModal).toHaveCount(0, { timeout: 30000 });
    await expect(page.getByRole("cell", { name: "Đã khóa", exact: true }).first()).toBeVisible({ timeout: 15000 });

    // 6. Đăng xuất, đăng nhập SALE SG: không thấy menu Hệ thống & mở /tai-khoan bị chặn
    await page.getByRole("button", { name: "Đăng xuất" }).click();
    await page.waitForURL((url) => url.pathname.startsWith("/login"), { timeout: 30000 });

    await login(page, SALE_SG_USERNAME);
    await expect(page.getByText("Tài khoản nhân sự")).toHaveCount(0);
    await page.goto(`${baseUrl}/tai-khoan`);
    await expect(page.getByText(/AUTH-002|Không đủ quyền/).first()).toBeVisible({ timeout: 30000 });
  });
});
