import { expect, test } from "@playwright/test";

import { startE2eEnvironment } from "./e2e-harness.js";

const SALE_USERNAME = "sale.sg@nhungcogai.local";
const VALID_PASSWORD = process.env.SEED_DEFAULT_PASSWORD || "MatKhauDev@123";

let envHandle = null;
let baseUrl = "";
let createdOrderUrl = "";

test.describe("Checklist luồng sống còn UC-01 & UC-09", () => {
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

  /**
   * `getByRole("alert")` mặc định bắt cả announcer ẩn của Next.js
   * (`#__next-route-announcer__`), nên chỉ xét các `[role="alert"]` của ứng dụng.
   */
  const appAlerts = (page) =>
    page.locator('[role="alert"]').filter({ hasNot: page.locator("#__next-route-announcer__") });

  test("Mở /login khi chưa đăng nhập: form sạch, không báo AUTH-001", async ({ page }) => {
    await page.goto(`${baseUrl}/login`);
    await expect(page.locator("#login-username")).toBeVisible();
    await expect(page.locator("#login-password")).toBeVisible();
    await expect(page.locator('[role="alert"]:not(#__next-route-announcer__)')).toHaveCount(0);
  });

  test("Chưa đăng nhập mở thẳng /don-hang: không lộ giao diện đơn hàng và đẩy về /login sạch", async ({ page }) => {
    await page.goto(`${baseUrl}/don-hang`);
    // Chuyển về /login không gắn ?reason=expired
    await expect(page).toHaveURL(/\/login$/);
    // Form đăng nhập hiện sạch
    await expect(page.locator("#login-username")).toBeVisible();
    await expect(page.locator("#login-password")).toBeVisible();
    // Không có cảnh báo AUTH-001
    await expect(appAlerts(page).filter({ hasText: "AUTH-001" })).toHaveCount(0);
    // Không hiển thị tiêu đề "Danh sách Đơn hàng" của trang đơn hàng
    await expect(page.getByRole("heading", { name: "Danh sách Đơn hàng" })).toHaveCount(0);
  });

  test("Đang ở trang nội bộ mà phiên hết hạn: đẩy về /login?reason=expired kèm AUTH-001", async ({ page }) => {
    await page.goto(`${baseUrl}/login`);
    await page.locator("#login-username").fill(SALE_USERNAME);
    await page.locator("#login-password").fill(VALID_PASSWORD);
    await page.getByRole("button", { name: "Đăng nhập" }).click();
    await expect(page).toHaveURL(/\/don-hang$/);
    // Chờ trang /don-hang tải xong (heading + 1 dòng dữ liệu) để tránh race khi clearCookies
    await expect(page.getByRole("heading", { name: "Danh sách Đơn hàng" })).toBeVisible();
    await expect(page.locator("tbody tr").first()).toBeVisible();
    await page.context().clearCookies();
    // Kích hoạt API trên trang (ví dụ bấm chip "Chờ soạn")
    await page.getByRole("button", { name: "Chờ soạn" }).click();
    // Chuyển về /login?reason=expired
    await expect(page).toHaveURL(/\/login\?reason=expired$/);
    const alert = appAlerts(page).filter({ hasText: "AUTH-001" });
    await expect(alert).toBeVisible();
    await expect(alert).toContainText("Phiên đăng nhập đã hết hạn");
    await expect(page.locator("#login-username")).toBeVisible();
  });

  test("Đăng nhập sai mật khẩu", async ({ page }) => {
    await page.goto(`${baseUrl}/login`);
    await page.locator("#login-username").fill(SALE_USERNAME);
    await page.locator("#login-password").fill("SaiMatKhau@999");
    await page.getByRole("button", { name: "Đăng nhập" }).click();

    const alert = page.getByRole("alert").filter({ hasText: "AUTH-003" });
    await expect(alert).toBeVisible();
    await expect(page.locator("#login-username")).toHaveValue(SALE_USERNAME);
    await expect(page.locator("#login-password")).toHaveValue("SaiMatKhau@999");
    await expect(page).toHaveURL(/\/login$/);
  });

  test("Đăng nhập đúng tài khoản SALE_CSKH (SG)", async ({ page }) => {
    await page.goto(`${baseUrl}/login`);
    await page.locator("#login-username").fill(SALE_USERNAME);
    await page.locator("#login-password").fill(VALID_PASSWORD);
    await page.getByRole("button", { name: "Đăng nhập" }).click();

    await expect(page).toHaveURL(/\/don-hang$/);
    await expect(page.getByRole("heading", { name: "Danh sách Đơn hàng" })).toBeVisible();
    await expect(page.locator("tbody tr").first()).toBeVisible();
    await expect(page.getByText(/Trang 1 \/ \d+ · Tổng \d+ bản ghi/)).toBeVisible();
  });

  test("Đã đăng nhập mà mở lại /login thì tự chuyển về /don-hang", async ({ page }) => {
    await page.goto(`${baseUrl}/login`);
    await page.locator("#login-username").fill(SALE_USERNAME);
    await page.locator("#login-password").fill(VALID_PASSWORD);
    await page.getByRole("button", { name: "Đăng nhập" }).click();
    await expect(page).toHaveURL(/\/don-hang$/);

    await page.goto(`${baseUrl}/login`);

    await expect(page).toHaveURL(/\/don-hang$/);
    await expect(page.getByRole("heading", { name: "Danh sách Đơn hàng" })).toBeVisible();
    await expect(page.locator("#login-username")).toHaveCount(0);
  });

  test("Tạo đơn hàng mới hợp lệ (chọn sản phẩm/combo, nhập SĐT khách hàng)", async ({ page }) => {
    await page.goto(`${baseUrl}/login`);
    await page.locator("#login-username").fill(SALE_USERNAME);
    await page.locator("#login-password").fill(VALID_PASSWORD);
    await page.getByRole("button", { name: "Đăng nhập" }).click();
    await expect(page).toHaveURL(/\/don-hang$/);

    await page.getByRole("button", { name: "+ Tạo đơn mới" }).click();
    await expect(page).toHaveURL(/\/don-hang\/tao$/);

    await page.locator("#order-customer-phone").fill("0907888999");
    await page.locator("#order-customer-name").fill("Nguyễn Thị Phương Thảo Quỳnh Anh");
    await page.locator("#order-delivery-address").fill("72 Nguyễn Thị Minh Khai, Quận 3");

    // Chọn Combo 5 (45.000 đ) + phí ship mặc định 20.000 đ = 65.000 đ
    const comboSelect = page.locator("#line-combo-0");
    await expect(comboSelect.locator("option", { hasText: "Combo 5" })).toHaveCount(1);
    const combo5Value = await comboSelect
      .locator("option", { hasText: "Combo 5" })
      .getAttribute("value");
    await comboSelect.selectOption(combo5Value);

    await page.getByRole("button", { name: "Tạo đơn hàng" }).click();

    await expect(page).toHaveURL(/\/don-hang\/\d+$/);
    createdOrderUrl = page.url();

    await expect(page.getByText("Khối A: Thông tin đơn & Khách hàng")).toBeVisible();
    await expect(page.getByText("Chờ soạn").first()).toBeVisible();
    await expect(page.getByText("45.000 đ").first()).toBeVisible();
    await expect(page.getByText("20.000 đ").first()).toBeVisible();
    await expect(page.getByText("65.000 đ").first()).toBeVisible();
  });

  test("Tạo đơn hàng bị lỗi (bỏ trống trường bắt buộc hoặc vượt tồn)", async ({ page }) => {
    await page.goto(`${baseUrl}/login`);
    await page.locator("#login-username").fill(SALE_USERNAME);
    await page.locator("#login-password").fill(VALID_PASSWORD);
    await page.getByRole("button", { name: "Đăng nhập" }).click();
    await expect(page).toHaveURL(/\/don-hang$/);

    await page.goto(`${baseUrl}/don-hang/tao`);
    await expect(page.locator("#order-customer-phone")).toBeVisible();

    // 1. Bỏ trống trường bắt buộc
    await page.getByRole("button", { name: "Tạo đơn hàng" }).click();
    await expect(page.getByText("Vui lòng nhập số điện thoại khách hàng.")).toBeVisible();

    // 2. Nhập số lượng vượt tồn (300 hũ)
    await page.locator("#order-customer-phone").fill("0905556668");
    await page.locator("#order-customer-name").fill("Khách E2E Vượt Tồn");
    await page.locator("#order-delivery-address").fill("99 Hai Bà Trưng, Quận 1");
    await page.locator("#line-qty-0").fill("300");

    await page.getByRole("button", { name: "Tạo đơn hàng" }).click();

    const alert = page.getByRole("alert").filter({ hasText: "BIZ-004" });
    await expect(alert).toBeVisible();

    // Giữ nguyên toàn bộ dữ liệu đã nhập
    await expect(page.locator("#order-customer-phone")).toHaveValue("0905556668");
    await expect(page.locator("#order-customer-name")).toHaveValue("Khách E2E Vượt Tồn");
    await expect(page.locator("#order-delivery-address")).toHaveValue("99 Hai Bà Trưng, Quận 1");
    await expect(page.locator("#line-qty-0")).toHaveValue("300");
  });

  test("Hủy đơn hàng vừa tạo từ SCR-07", async ({ page }) => {
    expect(createdOrderUrl).toMatch(/\/don-hang\/\d+$/);

    await page.goto(`${baseUrl}/login`);
    await page.locator("#login-username").fill(SALE_USERNAME);
    await page.locator("#login-password").fill(VALID_PASSWORD);
    await page.getByRole("button", { name: "Đăng nhập" }).click();
    await expect(page).toHaveURL(/\/don-hang$/);

    await page.goto(createdOrderUrl);
    await expect(page.getByText("Khối A: Thông tin đơn & Khách hàng")).toBeVisible();

    await page.getByRole("button", { name: "Hủy đơn" }).click();

    const dialog = page.locator('[role="dialog"]');
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText("Xác nhận hủy đơn hàng");

    await dialog.getByRole("button", { name: "Xác nhận hủy đơn" }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByText("Đã hủy").first()).toBeVisible();
  });
});