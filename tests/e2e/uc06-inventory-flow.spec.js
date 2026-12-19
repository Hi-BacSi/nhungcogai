import { expect, test } from "@playwright/test";

import { startE2eEnvironment } from "./e2e-harness.js";

const BRANCH_OPS_USERNAME = "bep.sg@nhungcogai.local";
const SALE_USERNAME = "sale.sg@nhungcogai.local";
const ACCOUNTANT_USERNAME = "ketoan@nhungcogai.local";
const VALID_PASSWORD = process.env.SEED_DEFAULT_PASSWORD || "MatKhauDev@123";

let envHandle = null;
let baseUrl = "";

/** Đăng nhập qua form `/login` rồi chờ rời khỏi trang đăng nhập. */
async function login(page, username) {
  await page.goto(`${baseUrl}/login`);
  await page.locator("#login-username").fill(username);
  await page.locator("#login-password").fill(VALID_PASSWORD);
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"), {
    timeout: 30000,
  });
}

/** Mở trang `/ton-kho` và chờ tiêu đề hiển thị. */
async function openInventory(page) {
  await page.goto(`${baseUrl}/ton-kho`);
  await expect(
    page.getByRole("heading", { name: "Tồn kho Tủ lạnh (FEFO)" }),
  ).toBeVisible({ timeout: 30000 });
}

test.describe("Checklist UC-06 · Màn hình Tồn kho Tủ lạnh FEFO (E2E)", () => {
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

  test("BRANCH_OPS Sài Gòn đi từ /me-nau sang /ton-kho: KPI 103/10/5 hộp, FEFO đúng và hiện lô hết hàng khi tích chọn", async ({
    page,
  }) => {
    test.setTimeout(150000);

    await login(page, BRANCH_OPS_USERNAME);
    await page.goto(`${baseUrl}/me-nau`);
    await expect(
      page.getByRole("heading", { name: "Ghi nhận Mẻ nấu & Nhập lô" }),
    ).toBeVisible({ timeout: 30000 });

    // Mở khóa liên kết SCR-03 → SCR-04
    await page.getByRole("link", { name: /Xem tủ lạnh FEFO/ }).click();
    await page.waitForURL((url) => url.pathname === "/ton-kho", { timeout: 30000 });
    await expect(
      page.getByRole("heading", { name: "Tồn kho Tủ lạnh (FEFO)" }),
    ).toBeVisible();

    // 3 thẻ KPI khớp số tính tay trên seed: 103 / 10 / 5 hộp
    await expect(page.getByTestId("kpi-available-value")).toHaveText("103 hộp", {
      timeout: 30000,
    });
    await expect(page.getByTestId("kpi-expiring-soon-value")).toHaveText("10 hộp");
    await expect(page.getByTestId("kpi-expired-value")).toHaveText("5 hộp");

    // Mặc định ẩn lô remaining_quantity = 0 → còn 4 lô đúng thứ tự FEFO
    const rows = page.locator('tbody tr[data-testid^="inventory-row-"]');
    await expect(rows).toHaveCount(4, { timeout: 30000 });
    const codes = await rows.evaluateAll((els) =>
      els.map((el) => el.getAttribute("data-testid")?.replace("inventory-row-", "")),
    );
    expect(codes).toEqual([
      "SG-20261206-01",
      "SG-20261210-01",
      "SG-20261217-01",
      "SG-20261218-01",
    ]);

    // BRANCH_OPS thấy cột Giá vốn/hộp và nút + Ghi nhận mẻ nấu
    await expect(page.locator("thead th", { hasText: "Giá vốn/hộp" })).toBeVisible();
    await expect(page.locator('main a[href="/me-nau"]')).toBeVisible();

    // Tích "Hiện cả lô đã hết hàng" → thấy thêm SG-20261212-01 còn 0, KPI không đổi
    await page.locator("#inventory-include-empty").check();
    await expect(rows).toHaveCount(5, { timeout: 30000 });
    const zeroRow = page.locator('[data-testid="inventory-row-SG-20261212-01"]');
    await expect(zeroRow).toBeVisible();
    await expect(zeroRow.locator("td").nth(7)).toHaveText("0");
    await expect(page.getByTestId("kpi-available-value")).toHaveText("103 hộp");
    await expect(page.getByTestId("kpi-expiring-soon-value")).toHaveText("10 hộp");
    await expect(page.getByTestId("kpi-expired-value")).toHaveText("5 hộp");

    // Đối chiếu API: summary 103/10/5 và giá trị tồn khả dụng 409.699 đ
    const apiRes = await page.request.get(`${baseUrl}/api/inventory/batches`);
    expect(apiRes.status()).toBe(200);
    const apiBody = await apiRes.json();
    expect(apiBody.summary).toEqual({
      available_quantity: 103,
      expiring_soon_quantity: 10,
      expired_quantity: 5,
    });
    const availableValue = apiBody.data
      .filter((row) => row.expiry_status !== "DA_QUA_HAN")
      .reduce((sum, row) => sum + row.remaining_quantity * row.unit_actual_cost_vnd, 0);
    expect(availableValue).toBe(409699);
  });

  test("SALE_CSKH Sài Gòn xem KPI và bảng lô nhưng không thấy cột Giá vốn, không có nút + Ghi nhận mẻ nấu", async ({
    page,
  }) => {
    test.setTimeout(120000);

    await login(page, SALE_USERNAME);
    await openInventory(page);

    await expect(page.getByTestId("kpi-available-value")).toHaveText("103 hộp", {
      timeout: 30000,
    });
    await expect(page.locator('tbody tr[data-testid^="inventory-row-"]')).toHaveCount(4, {
      timeout: 30000,
    });

    // Ẩn hoàn toàn cột Giá vốn và nút + Ghi nhận mẻ nấu
    await expect(page.locator("thead th", { hasText: "Giá vốn/hộp" })).toHaveCount(0);
    await expect(page.locator('main a[href="/me-nau"]')).toHaveCount(0);
    await expect(page.getByRole("link", { name: "+ Ghi nhận mẻ nấu" })).toHaveCount(0);

    // API trả JSON không chứa key giá vốn nào với SALE_CSKH
    const apiRes = await page.request.get(`${baseUrl}/api/inventory/batches`);
    expect(apiRes.status()).toBe(200);
    const apiBody = await apiRes.json();
    expect(apiBody.data.length).toBeGreaterThan(0);
    for (const row of apiBody.data) {
      expect(row).not.toHaveProperty("ingredient_cost_vnd");
      expect(row).not.toHaveProperty("unit_actual_cost_vnd");
    }
  });

  test("ACCOUNTANT lọc chi nhánh Bảo Lộc: thấy 'Tủ lạnh chưa có lô nào' và Tồn khả dụng 0 hộp (TC-31)", async ({
    page,
  }) => {
    test.setTimeout(120000);

    await login(page, ACCOUNTANT_USERNAME);
    await openInventory(page);

    // Kế toán toàn hệ thống được chọn chi nhánh
    const branchSelect = page.locator("#inventory-filter-branch");
    await expect(branchSelect).toBeVisible({ timeout: 30000 });
    await branchSelect.selectOption({ label: "Bảo Lộc" });

    await expect(page.getByText("Tủ lạnh chưa có lô nào")).toBeVisible({
      timeout: 30000,
    });
    await expect(page.getByTestId("kpi-available-value")).toHaveText("0 hộp");
    await expect(page.getByTestId("kpi-expiring-soon-value")).toHaveText("0 hộp");
    await expect(page.getByTestId("kpi-expired-value")).toHaveText("0 hộp");
    await expect(
      page.locator('tbody tr[data-testid^="inventory-row-"]'),
    ).toHaveCount(0);
  });
});
