import { expect, test } from "@playwright/test";

import { startE2eEnvironment } from "./e2e-harness.js";

const SALE_SG_USERNAME = "sale.sg@nhungcogai.local";
const SHIPPER_USERNAME = "shipper.sg@nhungcogai.local";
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

async function completeDeliveryCard(page, orderCode, amountVnd) {
  const card = page.getByTestId(`delivery-card-${orderCode}`);
  await expect(card).toBeVisible({ timeout: 30000 });
  const startBtn = card.getByRole("button", { name: "Bắt đầu giao" });
  const payBtn = card.getByRole("button", { name: "Xác nhận thu tiền & Hoàn tất" });
  await expect(startBtn.or(payBtn)).toBeVisible({ timeout: 30000 });
  if (await startBtn.isVisible()) {
    const startRespPromise = page.waitForResponse(
      (res) => res.url().includes(`/orders/`) && res.url().includes("/start-delivery"),
      { timeout: 30000 },
    );
    await startBtn.click();
    const startResp = await startRespPromise;
    expect(startResp.status(), "start-delivery phải thành công").toBe(200);
  }
  await expect(payBtn).toBeVisible({ timeout: 30000 });
  await payBtn.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  const cashRadio = dialog.getByRole("radio", { name: "Tiền mặt" });
  await expect(cashRadio).not.toBeChecked({ timeout: 5000 });
  await cashRadio.check();
  await dialog.locator("#collect-payment-amount").fill(String(amountVnd));
  const payRespPromise = page.waitForResponse(
    (res) => res.url().includes("/payments") && res.request().method() === "POST",
    { timeout: 30000 },
  );
  await dialog.getByRole("button", { name: "Xác nhận thu tiền & Hoàn tất" }).click();
  let payResp;
  try {
    payResp = await payRespPromise;
  } catch (err) {
    const dialogText = await dialog.textContent().catch(() => "<hộp thoại đã đóng>");
    throw new Error(
      `Không nhận được POST /payments cho ${orderCode}. Nội dung hộp thoại: ${dialogText}. Gốc: ${err.message}`,
    );
  }
  if (payResp.status() !== 201) {
    const text = await payResp.text().catch(() => "");
    throw new Error(`POST /payments thất bại: status=${payResp.status()} body=${text}`);
  }
  await expect(dialog).toHaveCount(0, { timeout: 30000 });
}

test.describe("Checklist UC-26 · Cập nhật kết quả chăm sóc khách hàng (E2E)", () => {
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

  test("4 kết quả chăm sóc, prefill nhanh UC-09, hồ sơ khách, ghi chú & bật lại chăm sóc", async ({
    page,
  }) => {
    test.setTimeout(240000);

    // 1. SHIPPER hoàn tất 2 đơn giao → tạo nhắc cho Chị Hương (0909444555) & Anh Minh (0908765432)
    await login(page, SHIPPER_USERNAME);
    await completeDeliveryCard(page, "ORD-SG-20261218-004", 65000);
    await completeDeliveryCard(page, "ORD-SG-20261217-001", 45000);
    await logout(page);

    // 2. SALE SG mở SCR-15 xem danh sách nhắc & đánh dấu REORDERED
    await login(page, SALE_SG_USERNAME);
    await page.goto(`${baseUrl}/cham-soc-khach-hang`);
    await expect(
      page.getByRole("heading", { name: "Nhắc gọi khách hàng mua lại" }),
    ).toBeVisible({ timeout: 30000 });
    await page.getByRole("button", { name: "Tất cả", exact: true }).click();
    await expect(page.getByText("Chị Hương").first()).toBeVisible({ timeout: 30000 });

    const huongRow = page.locator("tbody tr", { hasText: "Chị Hương" }).first();
    await huongRow.getByRole("button", { name: "Cập nhật kết quả" }).click();
    const modal = page.getByRole("dialog");
    await expect(modal).toBeVisible();
    await modal.getByRole("radio", { name: /Khách đặt mua lại/ }).check();
    await modal.locator("#care-outcome-note").fill("Khách đặt lại 10 hộp");
    await modal.getByRole("button", { name: "Lưu kết quả chăm sóc" }).click();
    await expect(modal).toHaveCount(0, { timeout: 30000 });

    // Kiểm tra banner thành công & nút chuyển nhanh tạo đơn điền sẵn khách
    const quickOrderLink = page.getByRole("link", { name: /Tạo đơn mới cho Chị Hương/ });
    await expect(quickOrderLink).toBeVisible({ timeout: 30000 });
    await quickOrderLink.click();
    await page.waitForURL((url) => url.pathname === "/don-hang/tao", { timeout: 30000 });
    await expect(page.locator("#order-customer-phone")).toHaveValue("0909444555");
    await expect(page.locator("#order-customer-name")).toHaveValue("Chị Hương", { timeout: 15000 });

    // 3. Quay lại SCR-15, cập nhật chuỗi STILL_HAS_STOCK → UNREACHABLE → TASTE_MISMATCH cho Anh Minh
    await page.goto(`${baseUrl}/cham-soc-khach-hang`);
    await page.getByRole("button", { name: "Tất cả", exact: true }).click();
    const minhRow = page.locator("tbody tr", { hasText: "Anh Minh" }).first();
    await expect(minhRow).toBeVisible({ timeout: 30000 });
    await minhRow.getByRole("button", { name: "Cập nhật kết quả" }).click();
    await expect(modal).toBeVisible();
    await modal.getByRole("radio", { name: /Khách báo vẫn còn hàng/ }).check();
    await expect(modal.locator("#care-next-follow-up")).not.toHaveValue("");
    await modal.getByRole("button", { name: "Lưu kết quả chăm sóc" }).click();
    await expect(modal).toHaveCount(0, { timeout: 30000 });

    // Nhắc nối tiếp mới của Anh Minh (Chờ gọi) → chọn Chưa liên lạc được (+1 ngày)
    await page.getByRole("button", { name: "Tất cả", exact: true }).click();
    const minhPendingRow = page
      .locator("tbody tr", { hasText: "Anh Minh" })
      .filter({ hasText: "Chờ gọi" })
      .first();
    await expect(minhPendingRow).toBeVisible({ timeout: 30000 });
    await minhPendingRow.getByRole("button", { name: "Cập nhật kết quả" }).click();
    await expect(modal).toBeVisible();
    await modal.getByRole("radio", { name: /Chưa liên lạc được/ }).check();
    await modal.getByRole("button", { name: "Lưu kết quả chăm sóc" }).click();
    await expect(modal).toHaveCount(0, { timeout: 30000 });

    // Nhắc nối tiếp tiếp theo → TASTE_MISMATCH lý do chua quá
    await page.getByRole("button", { name: "Tất cả", exact: true }).click();
    const minhPendingRow2 = page
      .locator("tbody tr", { hasText: "Anh Minh" })
      .filter({ hasText: "Chờ gọi" })
      .first();
    await expect(minhPendingRow2).toBeVisible({ timeout: 30000 });
    await minhPendingRow2.getByRole("button", { name: "Cập nhật kết quả" }).click();
    await expect(modal).toBeVisible();
    await modal.getByRole("radio", { name: /Khách chê không hợp khẩu vị/ }).check();
    await modal.getByRole("button", { name: "Lưu kết quả chăm sóc" }).click();
    await expect(modal).toHaveCount(0, { timeout: 30000 });

    // 4. Mở hồ sơ chăm sóc khách của Anh Minh: Tạm dừng nhắc, thêm ghi chú, bật lại chăm sóc
    await page.goto(`${baseUrl}/cham-soc-khach-hang`);
    await page.locator("#care-reminder-status").selectOption("COMPLETED");
    await page
      .locator("tbody tr", { hasText: "Anh Minh" })
      .first()
      .getByRole("link", { name: "Anh Minh" })
      .click();
    await page.waitForURL((url) => url.pathname.includes("/cham-soc-khach-hang/khach-hang/"), {
      timeout: 30000,
    });
    await expect(page.getByText("Tạm dừng nhắc").first()).toBeVisible({ timeout: 30000 });
    await expect(page.getByText("Khách báo vẫn còn hàng").first()).toBeVisible();
    await expect(page.getByText("Chưa liên lạc được").first()).toBeVisible();
    await expect(page.getByText("Khách chê không hợp khẩu vị").first()).toBeVisible();

    await page.locator("#care-note-input").fill("Khách dặn gọi lại sau 17h");
    await page.getByRole("button", { name: "Lưu ghi chú" }).click();
    await expect(page.getByText("Khách dặn gọi lại sau 17h").first()).toBeVisible({
      timeout: 30000,
    });

    await page.getByRole("button", { name: "Bật lại chăm sóc" }).click();
    await expect(page.getByText("Đang chăm sóc").first()).toBeVisible({ timeout: 30000 });
  });
});
