import { expect, test } from "@playwright/test";

import { startE2eEnvironment } from "./e2e-harness.js";

const ADMIN_USERNAME = "admin@nhungcogai.local";
const ACCOUNTANT_USERNAME = "ketoan@nhungcogai.local";
const SALE_SG_USERNAME = "sale.sg@nhungcogai.local";
const BRANCH_OPS_USERNAME = "bep.sg@nhungcogai.local";
const SHIPPER_USERNAME = "shipper.sg@nhungcogai.local";
const VALID_PASSWORD = process.env.SEED_DEFAULT_PASSWORD || "MatKhauDev@123";

let envHandle = null;
let baseUrl = "";
let apiUrl = "";

async function login(page, username) {
  await page.goto(`${baseUrl}/login`);
  await page.locator("#login-username").fill(username);
  await page.locator("#login-password").fill(VALID_PASSWORD);
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"), {
    timeout: 30000,
  });
}

async function logout(page) {
  await page.getByRole("button", { name: "Đăng xuất" }).click();
  await page.waitForURL((url) => url.pathname.startsWith("/login"), {
    timeout: 30000,
  });
}

const appAlerts = (page) =>
  page.locator('[role="alert"]').filter({ hasNot: page.locator("#__next-route-announcer__") });

async function apiFetch(page, path, init = {}) {
  return page.evaluate(
    async ({ apiBase, targetPath, requestInit }) => {
      const res = await fetch(`${apiBase}${targetPath}`, {
        credentials: "include",
        headers: { "Content-Type": "application/json", ...(requestInit.headers ?? {}) },
        ...requestInit,
      });
      const text = await res.text();
      let body = null;
      try {
        body = text ? JSON.parse(text) : null;
      } catch {
        body = text;
      }
      return { status: res.status, body };
    },
    { apiBase: apiUrl, targetPath: path, requestInit: init },
  );
}

test.describe("Checklist UC-32 — Báo cáo Lãi lỗ & Xuất CSV/PDF (SCR-09)", () => {
  test.describe.configure({ mode: "serial" });

  test.beforeAll(async () => {
    test.setTimeout(180000);
    envHandle = await startE2eEnvironment();
    baseUrl = envHandle.baseUrl;
    apiUrl = `${baseUrl}/api`;
  });

  test.afterAll(async () => {
    if (envHandle) {
      await envHandle.stop();
    }
  });

  test("TC-129 / TC-131 / TC-132: ADMIN xem 3 khối SG/BL/Tổng + E4, chặn from>to (VAL-005), kỳ rỗng 0 đ (E3)", async ({
    page,
  }) => {
    test.setTimeout(180000);

    await login(page, ADMIN_USERNAME);
    await page.waitForURL((url) => url.pathname === "/don-hang", { timeout: 30000 });

    // Sidebar có mục SCR-09 và bấm mở được.
    const menuLink = page.getByRole("link", { name: "Báo cáo Lãi lỗ" });
    await expect(menuLink).toBeVisible();
    await menuLink.click();
    await page.waitForURL((url) => url.pathname === "/bao-cao", { timeout: 30000 });

    // Số tự tính tay tháng 12/2026: SG 105.000 / 44.693 / 60.307; BL 0; Tổng 105.000 / 44.693 / 60.307
    const sgCard = page.getByTestId("pnl-card-SG");
    await expect(sgCard).toContainText("105.000 đ", { timeout: 30000 });
    await expect(sgCard).toContainText("44.693 đ");
    await expect(sgCard).toContainText("60.307 đ");

    const blCard = page.getByTestId("pnl-card-BL");
    await expect(blCard).toContainText("Chưa khai trương");
    await expect(blCard).toContainText("0 đ");

    const totalCard = page.getByTestId("pnl-card-TOTAL");
    await expect(totalCard).toContainText("105.000 đ");
    await expect(totalCard).toContainText("44.693 đ");
    await expect(totalCard).toContainText("60.307 đ");

    // Banner cảnh báo E4 + bảng bóc tách 7 cấu phần.
    await expect(page.getByTestId("pnl-e4-banner")).toContainText("Cảnh báo (E4)");
    await expect(page.getByText("Bảng bóc tách chi tiết cấu phần")).toBeVisible();
    await expect(page.getByRole("row", { name: /Lợi nhuận ròng/ })).toBeVisible();

    // TC-131: Từ ngày > Đến ngày → báo lỗi VAL-005, không đổi số liệu.
    await page.locator("#pnl-from").fill("2026-12-20");
    await page.locator("#pnl-to").fill("2026-12-01");
    await page.getByRole("button", { name: "Xem báo cáo" }).click();
    await expect(appAlerts(page).filter({ hasText: "VAL-005" })).toBeVisible({
      timeout: 30000,
    });

    // TC-132: kỳ rỗng 2024-01-01..2024-01-31 → hiện "Kỳ báo cáo chưa có giao dịch" + 0 đ.
    await page.locator("#pnl-from").fill("2024-01-01");
    await page.locator("#pnl-to").fill("2024-01-31");
    await page.getByRole("button", { name: "Xem báo cáo" }).click();
    await expect(page.getByText("Kỳ báo cáo chưa có giao dịch")).toBeVisible({
      timeout: 30000,
    });
    await expect(page.getByTestId("pnl-card-TOTAL")).toContainText("0 đ");
  });

  test("TC-130 / TC-133: Sale & Bếp & Shipper bị chặn (ẩn menu + 403 AUTH-002); Kế toán xem & xuất CSV/PDF, lỗi xuất E6 giữ nguyên số liệu", async ({
    page,
  }) => {
    test.setTimeout(180000);

    // 1. Sale & CSKH: ẩn menu + mở thẳng /bao-cao bị từ chối AUTH-002 + API 403.
    await login(page, SALE_SG_USERNAME);
    await page.waitForURL((url) => url.pathname === "/don-hang", { timeout: 30000 });
    await expect(page.getByRole("link", { name: "Báo cáo Lãi lỗ" })).toHaveCount(0);

    await page.goto(`${baseUrl}/bao-cao`);
    await expect(appAlerts(page).filter({ hasText: "AUTH-002" })).toBeVisible({
      timeout: 30000,
    });
    await expect(page.getByTestId("pnl-card-SG")).toHaveCount(0);

    const saleApi = await apiFetch(page, "/reports/pnl");
    expect(saleApi.status).toBe(403);
    expect(saleApi.body.code).toBe("AUTH-002");
    await logout(page);

    // 2. Branch Ops & Shipper cũng bị 403 AUTH-002 ở API.
    for (const username of [BRANCH_OPS_USERNAME, SHIPPER_USERNAME]) {
      await login(page, username);
      const denied = await apiFetch(page, "/reports/pnl");
      expect(denied.status).toBe(403);
      expect(denied.body.code).toBe("AUTH-002");
      await logout(page);
    }

    // 3. Kế toán (gán chi nhánh SG): chỉ thấy khối Sài Gòn, không thấy BL hay Tổng hợp; xuất CSV & PDF thành công.
    await login(page, ACCOUNTANT_USERNAME);
    await page.goto(`${baseUrl}/bao-cao`);
    await expect(page.getByTestId("pnl-card-SG")).toContainText("60.307 đ", {
      timeout: 30000,
    });
    await expect(page.getByTestId("pnl-card-BL")).toHaveCount(0);
    await expect(page.getByTestId("pnl-card-TOTAL")).toHaveCount(0);

    const csvDownloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Xuất CSV" }).click();
    const csvDownload = await csvDownloadPromise;
    expect(csvDownload.suggestedFilename()).toMatch(/\.csv$/);

    const pdfDownloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Xuất PDF" }).click();
    const pdfDownload = await pdfDownloadPromise;
    expect(pdfDownload.suggestedFilename()).toMatch(/\.pdf$/);

    // 4. TC-133 (E6): giả lập lỗi xuất → báo lỗi nhưng số liệu đang xem được giữ nguyên.
    await page.route("**/api/reports/pnl/exports*", async (route) => {
      await route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({
          code: "APP-000",
          message: "Máy chủ đang trục trặc, vui lòng thử lại sau một chút.",
          details: [],
        }),
      });
    });

    await page.getByRole("button", { name: "Xuất PDF" }).click();
    await expect(appAlerts(page).filter({ hasText: "APP-000" })).toBeVisible({
      timeout: 30000,
    });
    await expect(page.getByTestId("pnl-card-SG")).toContainText("60.307 đ");
  });
});
