import { expect, test } from "@playwright/test";

import { startE2eEnvironment } from "./e2e-harness.js";

const BRANCH_OPS_USERNAME = "bep.sg@nhungcogai.local";
const SHIPPER_USERNAME = "shipper.sg@nhungcogai.local";
const ACCOUNTANT_USERNAME = "ketoan@nhungcogai.local";
const VALID_PASSWORD = process.env.SEED_DEFAULT_PASSWORD || "MatKhauDev@123";

let envHandle = null;
let baseUrl = "";
let preparingOrderUrl = "";
let otherOrderUrl = "";

/** Đăng nhập qua form `/login` rồi chờ rời khỏi trang đăng nhập. */
async function login(page, username) {
  await page.goto(`${baseUrl}/login`);
  await page.locator("#login-username").fill(username);
  await page.locator("#login-password").fill(VALID_PASSWORD);
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"), {
    timeout: 30000,
  });
}

/** Đăng xuất bằng nút ở sidebar rồi chờ về trang `/login`. */
async function logout(page) {
  await page.getByRole("button", { name: "Đăng xuất" }).click();
  await page.waitForURL((url) => url.pathname.startsWith("/login"), {
    timeout: 30000,
  });
}

const appAlerts = (page) =>
  page.locator('[role="alert"]').filter({ hasNot: page.locator("#__next-route-announcer__") });

test.describe("Checklist UC-14 · Luồng Soạn, Xuất FEFO, Giao hàng & Hoàn tủ (E2E)", () => {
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

  test("Luồng chính: BRANCH_OPS xuất FEFO 5 hũ (103→98) → SHIPPER bắt đầu giao, giao thất bại → BRANCH_OPS nhập hoàn tủ (về 103)", async ({
    page,
  }) => {
    test.setTimeout(180000);

    // 1) BRANCH_OPS SG mở danh sách đơn và lấy link đơn PREPARING / đơn WAITING_PREP cho kịch bản 2.
    await login(page, BRANCH_OPS_USERNAME);
    await expect(page.getByRole("heading", { name: "Danh sách Đơn hàng" })).toBeVisible({
      timeout: 30000,
    });
    const preparingLink = page.getByRole("link", { name: "ORD-SG-20261218-003" });
    await expect(preparingLink).toBeVisible({ timeout: 30000 });
    preparingOrderUrl = `${baseUrl}${await preparingLink.getAttribute("href")}`;
    const otherLink = page.getByRole("link", { name: "ORD-SG-20261218-001" });
    if ((await otherLink.count()) > 0) {
      otherOrderUrl = `${baseUrl}${await otherLink.getAttribute("href")}`;
    }

    // 2) Mở SCR-07 đơn PREPARING → thấy người soạn & đề xuất FEFO 5 hũ từ SG-20261210-01.
    await page.goto(preparingOrderUrl);
    await expect(page.getByRole("heading", { name: /Đơn hàng #ORD-SG-20261218-003/ })).toBeVisible({
      timeout: 30000,
    });
    await expect(page.getByText("Đang soạn: Lê Quốc Bảo")).toBeVisible({ timeout: 30000 });
    await expect(page.getByText("Đề xuất xuất lô FEFO")).toBeVisible();
    await expect(page.getByText("SG-20261210-01").first()).toBeVisible();

    // Chọn phương thức INTERNAL_BIKE + phân công Shipper SG (Phạm Gia Huy).
    await page.locator("#prep-delivery-method").selectOption("INTERNAL_BIKE");
    await page.locator("#prep-shipper").selectOption({ label: "Phạm Gia Huy" });
    await page.getByRole("button", { name: /Xác nhận xuất FEFO/ }).click();

    // 3) Xuất FEFO thành công → thấy thông báo và lịch sử xuất lô SG-20261210-01.
    await expect(appAlerts(page).filter({ hasText: "Đã xuất FEFO 5 hũ" })).toBeVisible({
      timeout: 30000,
    });
    const blockC = page.locator("section", { hasText: "Khối C: Lịch sử xuất lô FEFO" });
    await expect(blockC.getByText("SG-20261210-01")).toBeVisible({ timeout: 30000 });
    await expect(blockC.getByText("Xuất tủ")).toBeVisible();
    await expect(page.getByText("Sẵn sàng giao").first()).toBeVisible({ timeout: 30000 });

    // 4) Tồn kho tủ lạnh giảm đúng 103 → 98 hộp.
    await page.goto(`${baseUrl}/ton-kho`);
    await expect(page.getByRole("heading", { name: "Tồn kho Tủ lạnh (FEFO)" })).toBeVisible({
      timeout: 30000,
    });
    await expect(page.getByTestId("kpi-available-value")).toHaveText("98 hộp", {
      timeout: 30000,
    });

    // 5) Đăng xuất BRANCH_OPS → SHIPPER SG đăng nhập, tự vào /giao-hang.
    await logout(page);
    await login(page, SHIPPER_USERNAME);
    await page.waitForURL((url) => url.pathname === "/giao-hang", { timeout: 30000 });
    await expect(page.getByRole("heading", { name: "Đơn giao & Thu tiền" })).toBeVisible({
      timeout: 30000,
    });
    // SHIPPER không thấy menu "Đơn hàng" trên sidebar.
    await expect(
      page.locator('nav[aria-label="Điều hướng chính"] a', { hasText: "Đơn hàng" }),
    ).toHaveCount(0);
    // Nút thu tiền UC-16: ẩn khi đơn còn READY_FOR_DELIVERY (INTERNAL_BIKE chưa bắt đầu giao).
    const card = page.getByTestId("delivery-card-ORD-SG-20261218-003");
    await expect(card).toBeVisible({ timeout: 30000 });
    await expect(
      card.getByRole("button", { name: "Xác nhận thu tiền & Hoàn tất" }),
    ).toHaveCount(0);

    // 6) Bắt đầu giao → trạng thái Đang giao (lúc này nút thu tiền mới xuất hiện).
    await card.getByRole("button", { name: "Bắt đầu giao" }).click();
    await expect(card.getByText("Đang giao").first()).toBeVisible({ timeout: 30000 });
    await expect(
      card.getByRole("button", { name: "Xác nhận thu tiền & Hoàn tất" }),
    ).toBeEnabled();

    // 7) Báo giao thất bại: bỏ trống lý do bị chặn BIZ-010, nhập lý do thì thành công.
    await card.getByRole("button", { name: "Giao thất bại" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Xác nhận giao thất bại" }).click();
    await expect(dialog.getByText("[BIZ-010]")).toBeVisible();
    await page.locator("#fail-delivery-reason").fill("Khách không nghe máy");
    await dialog.getByRole("button", { name: "Xác nhận giao thất bại" }).click();
    await expect(dialog).toHaveCount(0, { timeout: 30000 });

    // Đơn sang tab "Giao thất bại", không còn ở tab chờ giao.
    await page.getByRole("tab", { name: "Giao thất bại" }).click();
    const failedCard = page.getByTestId("delivery-card-ORD-SG-20261218-003");
    await expect(failedCard).toBeVisible({ timeout: 30000 });
    await expect(failedCard.getByText("Giao thất bại").first()).toBeVisible();

    // 8) BRANCH_OPS mở lại đơn DELIVERY_FAILED và bấm Nhập hoàn lại tủ.
    await logout(page);
    await login(page, BRANCH_OPS_USERNAME);
    await page.goto(preparingOrderUrl);
    await expect(page.getByRole("heading", { name: /Đơn hàng #ORD-SG-20261218-003/ })).toBeVisible({
      timeout: 30000,
    });
    await expect(page.getByText("Giao thất bại").first()).toBeVisible({ timeout: 30000 });
    await page.getByRole("button", { name: "Nhập hoàn lại tủ" }).click();
    await expect(appAlerts(page).filter({ hasText: "Đã nhập hoàn lại tủ 5 hũ" })).toBeVisible({
      timeout: 30000,
    });
    await expect(
      page.getByText("Đơn giao thất bại đã được xác nhận nhập hoàn lại tủ."),
    ).toBeVisible({ timeout: 30000 });

    // 9) Tồn kho quay lại đúng 103 hộp.
    await page.goto(`${baseUrl}/ton-kho`);
    await expect(page.getByRole("heading", { name: "Tồn kho Tủ lạnh (FEFO)" })).toBeVisible({
      timeout: 30000,
    });
    await expect(page.getByTestId("kpi-available-value")).toHaveText("103 hộp", {
      timeout: 30000,
    });
  });

  test("Tiêu cực & trạng thái rỗng: SHIPPER mở đơn người khác thấy [AUTH-002] không lộ PII; ACCOUNTANT lọc Bảo Lộc thấy trạng thái rỗng", async ({
    page,
  }) => {
    test.setTimeout(180000);

    // Mỗi test Playwright nhận context mới (không `storageState`) nên không còn phiên cũ.
    // 1) SHIPPER mở chi tiết đơn không được phân công → [AUTH-002], không lộ tên/SĐT.
    await login(page, SHIPPER_USERNAME);
    await page.waitForURL((url) => url.pathname === "/giao-hang", { timeout: 30000 });
    expect(otherOrderUrl).not.toBe("");
    await page.goto(otherOrderUrl);
    await expect(appAlerts(page).filter({ hasText: "[AUTH-002]" })).toBeVisible({
      timeout: 30000,
    });
    const mainText = await page.locator("main").innerText();
    expect(mainText).not.toContain("Chị Hương");
    expect(mainText).not.toContain("0909444555");
    expect(mainText).not.toContain("0909***555");

    // 2) ACCOUNTANT vào /giao-hang, lọc chi nhánh Bảo Lộc → không có đơn nào.
    await logout(page);
    await login(page, ACCOUNTANT_USERNAME);
    await page.goto(`${baseUrl}/giao-hang`);
    await expect(page.getByRole("heading", { name: "Đơn giao & Thu tiền" })).toBeVisible({
      timeout: 30000,
    });
    await page.locator("#delivery-filter-branch").selectOption("2");
    await page.getByRole("button", { name: "Lọc" }).click();
    await expect(
      page.getByText("Không có đơn nào cần giao hoặc chờ thu tiền"),
    ).toBeVisible({ timeout: 30000 });
  });
});
