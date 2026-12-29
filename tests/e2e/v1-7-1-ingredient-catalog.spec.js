import { expect, test } from "@playwright/test";

import { startE2eEnvironment } from "./e2e-harness.js";

const ADMIN_USERNAME = "admin@nhungcogai.local";
const BEP_USERNAME = "bep.sg@nhungcogai.local";
const KETOAN_USERNAME = "ketoan@nhungcogai.local";
const PASSWORD = process.env.SEED_DEFAULT_PASSWORD || "MatKhauDev@123";

let envHandle = null;
let baseUrl = "";
const uniqueCode = `ST_${String(Date.now() % 100000).padStart(5, "0")}`;

async function loginUi(page, username) {
  await page.goto(`${baseUrl}/login`);
  await page.locator("#login-username").fill(username);
  await page.locator("#login-password").fill(PASSWORD);
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"), { timeout: 30000 });
}

test.describe("Checklist v1.7.1 — Danh mục nguyên liệu trên SCR-19", () => {
  test.describe.configure({ mode: "serial" });

  test.beforeAll(async () => {
    test.setTimeout(180000);
    envHandle = await startE2eEnvironment();
    baseUrl = envHandle.baseUrl;
  });

  test.afterAll(async () => {
    if (envHandle) await envHandle.stop();
  });

  test("ADMIN tạo nguyên liệu mới trên SCR-19 và xuất hiện ngay trong ô chọn Nhập kho", async ({ page }) => {
    test.setTimeout(180000);
    await loginUi(page, ADMIN_USERNAME);
    await page.goto(`${baseUrl}/kho-nguyen-lieu`);

    await expect(page.getByRole("heading", { name: "Danh mục nguyên liệu" })).toBeVisible();
    await page.getByRole("button", { name: "+ Thêm nguyên liệu", exact: true }).click();
    await page.locator("#cat-code").fill(uniqueCode.toLowerCase());
    await page.locator("#cat-name").fill("Sữa tươi v1.7.1");
    await page.locator("#cat-unit").fill("hộp");
    await page.getByRole("button", { name: "Lưu nguyên liệu", exact: true }).click();

    await expect(page.locator('[role="alert"]').filter({ hasText: "Đã thêm nguyên liệu mới vào danh mục." })).toBeVisible({ timeout: 30000 });
    await expect(page.getByRole("cell", { name: uniqueCode, exact: true })).toBeVisible();
    await expect(page.locator("#ing-material option", { hasText: "Sữa tươi v1.7.1 (hộp)" })).toHaveCount(1);
  });

  test("Validate client (noValidate) và báo lỗi BIZ-025 khi trùng mã nguyên liệu", async ({ page }) => {
    test.setTimeout(180000);
    await loginUi(page, ADMIN_USERNAME);
    await page.goto(`${baseUrl}/kho-nguyen-lieu`);

    await page.getByRole("button", { name: "+ Thêm nguyên liệu", exact: true }).click();
    await page.getByRole("button", { name: "Lưu nguyên liệu", exact: true }).click();
    await expect(page.locator('[role="alert"]').filter({ hasText: "Vui lòng nhập mã nguyên liệu." })).toBeVisible();

    await page.locator("#cat-code").fill(uniqueCode);
    await page.locator("#cat-name").fill("Sữa tươi trùng mã");
    await page.locator("#cat-unit").fill("hộp");
    await page.getByRole("button", { name: "Lưu nguyên liệu", exact: true }).click();
    await expect(page.locator('[role="alert"]').filter({ hasText: "BIZ-025" })).toBeVisible({ timeout: 30000 });
  });

  test("ADMIN sửa tên/ĐVT và chuyển Ngưng dùng thì loại khỏi ô chọn Nhập kho", async ({ page }) => {
    test.setTimeout(180000);
    await loginUi(page, ADMIN_USERNAME);
    await page.goto(`${baseUrl}/kho-nguyen-lieu`);

    const row = page.locator("tbody tr").filter({ hasText: uniqueCode });
    await row.getByRole("button", { name: "Sửa", exact: true }).click();
    await expect(page.locator("#cat-code")).toBeDisabled();
    await page.locator("#cat-name").fill("Sữa tươi chỉnh sửa");
    await page.locator("#cat-unit").fill("lít");
    await page.locator("#cat-active").selectOption("false");
    await page.getByRole("button", { name: "Lưu thay đổi", exact: true }).click();

    await expect(page.locator('[role="alert"]').filter({ hasText: "Đã cập nhật thông tin nguyên liệu." })).toBeVisible({ timeout: 30000 });
    await expect(row.getByText("Ngưng dùng", { exact: true })).toBeVisible();
    await expect(page.locator("#ing-material option", { hasText: "Sữa tươi chỉnh sửa" })).toHaveCount(0);
  });

  test("BRANCH_OPS và ACCOUNTANT không thấy khối Danh mục nguyên liệu hay nút tạo/sửa", async ({ page }) => {
    test.setTimeout(180000);
    for (const username of [BEP_USERNAME, KETOAN_USERNAME]) {
      await page.context().clearCookies();
      if (page.url().startsWith(baseUrl)) await page.waitForURL(/\/login/, { timeout: 3000 }).catch(() => {});
      await loginUi(page, username);
      await page.goto(`${baseUrl}/kho-nguyen-lieu`);
      await expect(page.getByRole("heading", { name: "Kho nguyên liệu", exact: true })).toBeVisible();
      await expect(page.getByRole("heading", { name: "Danh mục nguyên liệu" })).toHaveCount(0);
      await expect(page.getByRole("button", { name: "+ Thêm nguyên liệu" })).toHaveCount(0);
      await expect(page.getByRole("button", { name: "Sửa", exact: true })).toHaveCount(0);
    }
  });

  test("Danh mục 0 dòng hiển thị gợi ý tiếng Việt rõ ràng cho ADMIN và BRANCH_OPS", async ({ page }) => {
    test.setTimeout(180000);
    const emptyPayload = { data: [], meta: { page: 1, limit: 100, total: 0, total_pages: 0 } };

    await page.route("**/api/ingredients*", async (route) => {
      if (route.request().method() === "GET") {
        await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(emptyPayload) });
        return;
      }
      await route.continue();
    });

    await loginUi(page, ADMIN_USERNAME);
    await page.goto(`${baseUrl}/kho-nguyen-lieu`);
    await expect(page.locator("#ing-material option", { hasText: "Chưa có nguyên liệu nào" })).toHaveCount(1);
    await expect(page.getByText("Chưa có nguyên liệu đang dùng — hãy bấm «+ Thêm nguyên liệu» ở mục Danh mục nguyên liệu phía trên.").first()).toBeVisible();

    await page.context().clearCookies();
    await loginUi(page, BEP_USERNAME);
    await page.goto(`${baseUrl}/kho-nguyen-lieu`);
    await expect(page.locator("#ing-material option", { hasText: "Chưa có nguyên liệu nào" })).toHaveCount(1);
    await expect(page.getByText("Chưa có nguyên liệu đang dùng — vui lòng liên hệ Chủ shop (Admin) để thêm vào danh mục.").first()).toBeVisible();
  });
});
