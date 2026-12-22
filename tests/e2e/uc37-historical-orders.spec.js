import { expect, test } from "@playwright/test";

import { startE2eEnvironment } from "./e2e-harness.js";

const ADMIN_USERNAME = "admin@nhungcogai.local";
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

test.describe("Checklist UC-37 · Nhập tay đơn hàng lịch sử (E2E)", () => {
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

  test("Admin mở SCR-17 từ SCR-05, lưu đơn lịch sử, thấy badge Đơn lịch sử và hủy đơn kèm lý do", async ({
    page,
  }) => {
    test.setTimeout(240000);

    await login(page, ADMIN_USERNAME);
    await page.goto(`${baseUrl}/don-hang`);
    await expect(page.getByRole("heading", { name: "Danh sách Đơn hàng" })).toBeVisible({
      timeout: 30000,
    });

    await page.getByRole("button", { name: "+ Nhập đơn lịch sử" }).click();
    await page.waitForURL((url) => url.pathname === "/don-hang/lich-su/tao", { timeout: 30000 });
    await expect(
      page.getByRole("heading", { name: "Nhập tay đơn hàng lịch sử" }),
    ).toBeVisible({ timeout: 30000 });

    await page.locator("#hist-walk-in").check();
    await page.locator("#hist-item-qty-0").fill("5");
    await page.locator("#hist-note").fill("Nhập bù đơn Notion E2E UC-37");

    await page.getByRole("button", { name: "Lưu đơn lịch sử" }).click();
    await page.waitForURL((url) => /^\/don-hang\/\d+$/.test(url.pathname), { timeout: 30000 });
    await expect(page.locator("text=Đơn lịch sử").first()).toBeVisible({ timeout: 15000 });
    await expect(page.getByText("Giá vốn lịch sử")).toBeVisible({ timeout: 15000 });

    await page.goto(`${baseUrl}/don-hang`);
    await expect(page.locator("text=Đơn lịch sử").first()).toBeVisible({ timeout: 30000 });

    await page.getByRole("link", { name: /ORD-SG/ }).first().click();
    await page.waitForURL((url) => /^\/don-hang\/\d+$/.test(url.pathname), { timeout: 30000 });
    await page.getByRole("button", { name: "Hủy đơn" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.locator("#confirm-dialog-reason").fill("Nhập nhầm đơn lịch sử E2E");
    await page.getByRole("button", { name: "Xác nhận hủy" }).click();
    await expect(page.getByText("Đã hủy", { exact: true }).first()).toBeVisible({ timeout: 15000 });
  });
});
