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

test.describe("Checklist UC-36 · Nhập CSV & Ẩn danh khách hàng Cách A (E2E)", () => {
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

  test("Admin nhập CSV (3 mới + 1 trùng FILL_EMPTY) và ẩn danh khách đã có đơn hoàn tất, giữ nguyên đơn cũ", async ({
    page,
  }) => {
    test.setTimeout(240000);

    await login(page, ADMIN_USERNAME);
    await page.goto(`${baseUrl}/khach-hang`);
    await expect(page.getByRole("heading", { name: "Quản lý khách hàng" })).toBeVisible({
      timeout: 30000,
    });

    // 1. Mở modal nhập CSV, kiểm tra trạng thái rỗng ban đầu
    await page.getByRole("button", { name: "Nhập từ CSV/Excel" }).click();
    const modal = page.getByRole("dialog");
    await expect(modal).toBeVisible();
    await expect(
      modal.getByText(/Chưa chọn tệp hoặc dán dữ liệu/),
    ).toBeVisible();

    // 2. Dán dữ liệu CSV gồm 3 khách mới + 1 khách trùng SĐT (Chị Lan 0901234567)
    const csv = [
      "phone,full_name,default_address,primary_branch_id,care_owner_username,source_channel,tags,note,has_prior_delivery_history,opening_loyalty_stamps,opening_loyalty_reason",
      "0909111001,Khách E2E Import 1,10 Nguyễn Trãi Q1,1,,ZALO,Khách VIP,Ghi chú 1,false,,",
      "0909111002,Khách E2E Import 2,20 Lê Lợi Q1,1,,FACEBOOK,,Ghi chú 2,false,,",
      "0909111003,Khách E2E Import 3,30 Hai Bà Trưng Q1,1,,TIKTOK,,Ghi chú 3,false,,",
      "0901234567,Tên Không Đè,,,,,,Ghi chú điền bổ sung E2E,false,,",
    ].join("\n");

    await modal.locator("#customer-import-paste").fill(csv);
    await modal.locator("#customer-import-strategy").selectOption("FILL_EMPTY");
    await modal.getByRole("button", { name: "Xem trước dữ liệu" }).click();

    await expect(
      modal.getByText(
        /Tổng 4 dòng · Hợp lệ 4 · Tạo mới 3 · Điền bổ sung 1 · Bỏ qua 0 · Lỗi 0/,
      ),
    ).toBeVisible({ timeout: 30000 });

    await modal.getByRole("button", { name: "Xác nhận lưu danh sách" }).click();
    await expect(
      modal.getByText("Đã lưu danh sách khách hàng nhập khẩu."),
    ).toBeVisible({ timeout: 30000 });

    await modal.getByRole("button", { name: "Đóng lại" }).click();
    await expect(modal).toHaveCount(0);

    // 3. Tìm khách mới vừa nhập
    await page.locator("#customer-filter-q").fill("0909111001");
    await page.getByRole("button", { name: "Tìm kiếm", exact: true }).click();
    await expect(page.getByText("Khách E2E Import 1").first()).toBeVisible({ timeout: 30000 });

    // 4. Tìm khách Chị Lan (0901234567) để mở Hồ sơ 360° và thực hiện ẩn danh
    await page.locator("#customer-filter-q").fill("0901234567");
    await page.getByRole("button", { name: "Tìm kiếm", exact: true }).click();
    await expect(page.getByText("Chị Lan").first()).toBeVisible({ timeout: 30000 });
    await page.getByRole("link", { name: "Hồ sơ 360°" }).first().click();
    await page.waitForURL((url) => /^\/khach-hang\/\d+$/.test(url.pathname), { timeout: 30000 });
    await expect(page.getByRole("heading", { name: "Chị Lan" })).toBeVisible({
      timeout: 30000,
    });
    await expect(page.getByText("Ghi chú điền bổ sung E2E")).toBeVisible({ timeout: 15000 });

    const orderTabBefore = await page.getByRole("tab", { name: /Đơn hàng/ }).textContent();
    expect(orderTabBefore).toContain("Đơn hàng (");

    // 5. Mở hộp thoại Ẩn danh, thử gửi thiếu lý do
    await page.getByRole("button", { name: "Ẩn danh khách" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Xác nhận ẩn danh" }).click();
    await expect(
      dialog.getByText("Vui lòng nhập lý do để lưu vào nhật ký đối chiếu."),
    ).toBeVisible();

    // 6. Nhập lý do hợp lệ và xác nhận ẩn danh
    await dialog
      .locator("#confirm-dialog-reason")
      .fill("Khách yêu cầu xóa dữ liệu theo NĐ 13/2023");
    await dialog.getByRole("button", { name: "Xác nhận ẩn danh" }).click();
    await expect(dialog).toHaveCount(0, { timeout: 30000 });

    await expect(page.getByRole("heading", { name: "Khách đã ẩn danh" })).toBeVisible({
      timeout: 30000,
    });
    await expect(page.getByText("Đã ẩn danh").first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Sửa hồ sơ" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Ẩn danh khách" })).toHaveCount(0);

    // 7. Tab Đơn hàng vẫn giữ nguyên danh sách đơn cũ
    await page.getByRole("tab", { name: /Đơn hàng/ }).click();
    await expect(page.getByText(/ORD-SG-/).first()).toBeVisible({ timeout: 15000 });
  });
});
