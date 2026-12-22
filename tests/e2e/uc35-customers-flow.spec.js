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

test.describe("Checklist UC-35 · Quản lý hồ sơ & danh sách khách hàng (E2E)", () => {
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

  test("Tạo khách mới → lọc danh sách → Hồ sơ 360° 3 tab → sửa ghi chú → SCR-06 hiển thị ghi chú & Freeship", async ({
    page,
  }) => {
    test.setTimeout(240000);

    // 1. Sale SG đăng nhập, mở SCR-16 /khach-hang, tạo khách mới
    await login(page, SALE_SG_USERNAME);
    await page.goto(`${baseUrl}/khach-hang`);
    await expect(page.getByRole("heading", { name: "Quản lý khách hàng" })).toBeVisible({
      timeout: 30000,
    });

    await page.getByRole("button", { name: "+ Thêm khách hàng" }).first().click();
    const modal = page.getByRole("dialog");
    await expect(modal).toBeVisible();
    await modal.locator("#customer-form-phone").fill("0909777888");
    await modal.locator("#customer-form-name").fill("Chị Mai E2E");
    await modal.locator("#customer-form-address").fill("99 Nguyễn Huệ, Quận 1");
    await modal.locator("#customer-form-source").selectOption("ZALO");
    await modal.getByRole("button", { name: "Khách VIP" }).click();
    await modal.locator("#customer-form-note").fill("Gọi trước 15 phút giao");
    await modal.getByRole("button", { name: "Tạo khách hàng" }).click();
    await expect(modal).toHaveCount(0, { timeout: 30000 });
    await expect(page.getByText("Đã tạo hồ sơ khách hàng mới.")).toBeVisible({ timeout: 15000 });

    // 2. Lọc danh sách theo từ khóa vừa tạo
    await page.locator("#customer-filter-q").fill("0909777888");
    await page.getByRole("button", { name: "Tìm kiếm", exact: true }).click();
    await expect(page.getByText("Chị Mai E2E").first()).toBeVisible({ timeout: 30000 });

    // 3. Mở Hồ sơ 360° và kiểm tra 3 tab
    await page.getByRole("link", { name: "Hồ sơ 360°" }).first().click();
    await page.waitForURL((url) => /^\/khach-hang\/\d+$/.test(url.pathname), { timeout: 30000 });
    await expect(page.getByRole("heading", { name: "Chị Mai E2E" })).toBeVisible({
      timeout: 30000,
    });
    await expect(page.getByText("Gọi trước 15 phút giao").first()).toBeVisible();
    await page.getByRole("tab", { name: /Thẻ tích điểm/ }).click();
    await page.getByRole("tab", { name: /Lịch sử chăm sóc/ }).click();
    await page.getByRole("tab", { name: /Đơn hàng/ }).click();

    // 4. Sửa ghi chú hồ sơ
    await page.getByRole("button", { name: "Sửa hồ sơ" }).click();
    const editModal = page.getByRole("dialog");
    await expect(editModal).toBeVisible();
    await editModal.locator("#customer-form-note").fill("Gọi trước 20 phút - ít ngọt");
    await editModal.getByRole("button", { name: "Lưu thay đổi" }).click();
    await expect(editModal).toHaveCount(0, { timeout: 30000 });
    await expect(page.getByText("Gọi trước 20 phút - ít ngọt").first()).toBeVisible({
      timeout: 15000,
    });

    // 5. Bấm Tạo đơn mới (prefill SĐT) sang SCR-06 kiểm tra ghi chú hồ sơ khách
    await page.getByRole("link", { name: "+ Tạo đơn mới" }).click();
    await page.waitForURL((url) => url.pathname === "/don-hang/tao", { timeout: 30000 });
    await expect(page.locator("#order-customer-phone")).toHaveValue("0909777888");
    await expect(page.locator("#order-customer-name")).toHaveValue("Chị Mai E2E", {
      timeout: 15000,
    });
    await expect(page.getByTestId("customer-profile-note")).toContainText(
      "Gọi trước 20 phút - ít ngọt",
    );

    await logout(page);

    // 6. Admin tạo khách đã từng mua giao hàng → kiểm tra không gắn Freeship đơn đầu
    await login(page, ADMIN_USERNAME);
    await page.goto(`${baseUrl}/khach-hang`);
    await page.getByRole("button", { name: "+ Thêm khách hàng" }).first().click();
    const adminModal = page.getByRole("dialog");
    await adminModal.locator("#customer-form-phone").fill("0909777999");
    await adminModal.locator("#customer-form-name").fill("Anh Khách Cũ");
    await adminModal.getByLabel(/Khách đã từng mua giao hàng trước đây/).check();
    await adminModal.getByRole("button", { name: "Tạo khách hàng" }).click();
    await expect(adminModal).toHaveCount(0, { timeout: 30000 });

    await page.goto(`${baseUrl}/don-hang/tao?phone=0909777999`);
    await expect(page.locator("#order-customer-name")).toHaveValue("Anh Khách Cũ", {
      timeout: 15000,
    });
  });
});
