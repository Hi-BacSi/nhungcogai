import { expect, test } from "@playwright/test";

import { startE2eEnvironment } from "./e2e-harness.js";

const ADMIN_USERNAME = "admin@nhungcogai.local";
const ACCOUNTANT_USERNAME = "ketoan@nhungcogai.local";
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
      return { status: res.status, body, text };
    },
    { apiBase: apiUrl, targetPath: path, requestInit: init },
  );
}

test.describe("Checklist v1.6 — Phân quyền tài chính theo chi nhánh (E2E)", () => {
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

  test("ADMIN tạo khoản chi Marketing đa chi nhánh 1.000.000 đ (SG 600k + BL 400k); ACCOUNTANT (SG) chỉ thấy SG, khóa chi nhánh và không lộ số liệu Bảo Lộc", async ({
    page,
  }) => {
    test.setTimeout(240000);

    // 1. ADMIN tạo khoản chi Marketing đa chi nhánh qua giao diện SCR-14
    await login(page, ADMIN_USERNAME);
    await page.goto(`${baseUrl}/chi-phi-marketing`);
    await expect(
      page.getByRole("heading", { name: "Chi phí Marketing theo chi nhánh" }),
    ).toBeVisible({ timeout: 30000 });
    await page.getByRole("button", { name: "+ Ghi nhận chi phí" }).first().click();
    const form = page.getByTestId("marketing-expense-form");
    await expect(form).toBeVisible({ timeout: 30000 });

    await form.locator("#mkt-category").selectOption("PHOTOGRAPHY");
    await form.locator("#mkt-total").fill("1000000");
    await form.locator("#mkt-funding").selectOption("EXTERNAL_OUT_OF_POCKET");
    await form.locator("#mkt-alloc-1").fill("600000");
    await form.locator("#mkt-alloc-2").fill("400000");
    await form.getByRole("button", { name: "Lưu chi phí marketing" }).click();

    await expect(
      appAlerts(page).filter({
        hasText: "Đã ghi nhận chi phí marketing và phân bổ chi nhánh thành công.",
      }),
    ).toBeVisible({ timeout: 30000 });

    await logout(page);

    // 2. ACCOUNTANT (SG) đăng nhập kiểm tra SCR-09
    await login(page, ACCOUNTANT_USERNAME);
    await page.goto(`${baseUrl}/bao-cao`);
    await expect(page.getByTestId("pnl-card-SG")).toBeVisible({ timeout: 30000 });
    await expect(page.getByTestId("pnl-card-BL")).toHaveCount(0);
    await expect(page.getByTestId("pnl-card-TOTAL")).toHaveCount(0);
    const baoCaoMain = await page.locator("main").innerText();
    expect(baoCaoMain).not.toContain("Bảo Lộc");
    expect(baoCaoMain).not.toContain("Tổng hợp");
    expect(baoCaoMain).toContain("600.000 đ");

    // CSV xuất qua API bằng phiên Kế toán SG: chỉ có SG, không có Bảo Lộc / Tổng hợp
    const csvRes = await apiFetch(page, "/reports/pnl/exports?format=csv");
    expect(csvRes.status).toBe(200);
    expect(csvRes.text).toContain("Chi nhánh Sài Gòn");
    expect(csvRes.text).not.toContain("Bảo Lộc");
    expect(csvRes.text).not.toContain("Tổng hợp");
    expect(csvRes.text).not.toContain("400000");

    // 3. ACCOUNTANT (SG) kiểm tra SCR-14 (Bẫy 2)
    await page.goto(`${baseUrl}/chi-phi-marketing`);
    await expect(
      page.getByRole("heading", { name: "Chi phí Marketing theo chi nhánh" }),
    ).toBeVisible({ timeout: 30000 });
    const mktBranch = page.locator("#mkt-filter-branch");
    await expect(mktBranch).toBeDisabled({ timeout: 30000 });
    await expect(mktBranch).toHaveValue("1");
    await expect(page.locator("main")).toContainText("600.000 đ", { timeout: 30000 });
    const mktMain = await page.locator("main").innerText();
    expect(mktMain).not.toContain("1.000.000 đ");
    expect(mktMain).not.toContain("400.000 đ");

    // 4. ACCOUNTANT (SG) kiểm tra khóa cứng Sài Gòn trên SCR-12, SCR-13, SCR-04, SCR-05
    await page.goto(`${baseUrl}/quy-chi-nhanh`);
    await expect(page.getByRole("heading", { name: /Sổ quỹ/ })).toBeVisible({ timeout: 30000 });
    await expect(page.locator("#cashbook-branch-filter")).toHaveCount(0);
    await expect(page.locator("main")).toContainText("Phạm vi: Sài Gòn", { timeout: 30000 });

    await page.goto(`${baseUrl}/chi-phi`);
    await expect(page.getByRole("heading", { name: /Chi phí Vận hành/ })).toBeVisible({
      timeout: 30000,
    });
    await expect(page.locator("#chi-phi-branch-filter")).toHaveCount(0);

    await page.goto(`${baseUrl}/ton-kho`);
    await expect(
      page.getByRole("heading", { name: "Tồn kho Tủ lạnh (FEFO)" }),
    ).toBeVisible({ timeout: 30000 });
    await expect(page.locator("#inventory-filter-branch")).toHaveCount(0);
    await expect(page.getByTestId("inventory-locked-branch")).toContainText("Sài Gòn");

    await page.goto(`${baseUrl}/don-hang`);
    await expect(page.locator("#filter-branch")).toBeDisabled({ timeout: 30000 });
    await expect(page.locator("#filter-branch")).toHaveValue("1");

    // 5. Gọi trực tiếp API chéo chi nhánh Bảo Lộc → 403 AUTH-002; GET /api/branches chỉ trả SG
    const crossPaths = [
      "/branches?branch_id=2",
      "/marketing-expenses?branch_id=2",
      "/operating-expenses?branch_id=2",
      "/cashbook/summary?branch_id=2",
      "/reports/pnl?branch_id=2",
    ];
    for (const path of crossPaths) {
      const res = await apiFetch(page, path);
      expect(res.status, `Chờ 403 AUTH-002 cho ${path}, nhận ${res.status}`).toBe(403);
      expect(res.body.code).toBe("AUTH-002");
    }
    const branchesRes = await apiFetch(page, "/branches");
    expect(branchesRes.status).toBe(200);
    expect(branchesRes.body.data).toHaveLength(1);
    expect(branchesRes.body.data[0].code).toBe("SG");

    // 6. ADMIN kiểm tra SCR-18: chọn Kế toán thấy radio bắt buộc đúng 1 chi nhánh
    await logout(page);
    await login(page, ADMIN_USERNAME);
    await page.goto(`${baseUrl}/tai-khoan`);
    await expect(page.getByRole("heading", { name: /Tài khoản nhân sự/ })).toBeVisible({
      timeout: 30000,
    });
    await page.getByRole("button", { name: "+ Tạo tài khoản" }).first().click();
    const modal = page.getByRole("dialog");
    await expect(modal).toBeVisible({ timeout: 30000 });
    await modal.getByText("Kế toán", { exact: true }).click();
    await expect(modal.getByText("Bắt buộc chọn đúng 1 chi nhánh")).toBeVisible();
    const radios = modal.locator('input[type="radio"][name="branch-ACCOUNTANT"]');
    await expect(radios).toHaveCount(2);
    await expect(modal.locator('input[type="checkbox"][name="branch-ACCOUNTANT"]')).toHaveCount(0);
  });
});
