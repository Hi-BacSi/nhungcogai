import { expect, test } from "@playwright/test";

import { startE2eEnvironment } from "./e2e-harness.js";

const ADMIN_USERNAME = "admin@nhungcogai.local";
const BRANCH_OPS_USERNAME = "bep.sg@nhungcogai.local";
const SHIPPER_USERNAME = "shipper.sg@nhungcogai.local";
const VALID_PASSWORD = process.env.SEED_DEFAULT_PASSWORD || "MatKhauDev@123";

let envHandle = null;
let baseUrl = "";
let apiUrl = "";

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

test.describe("Checklist UC-25 · Nhắc gọi khách hàng mua lại SCR-15 (E2E)", () => {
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

  test("ADMIN hoàn tất đơn giao hàng → tự tạo nhắc hôm nay hiển thị trên SCR-15, mở modal lịch sử và kiểm tra trạng thái rỗng", async ({
    page,
  }) => {
    test.setTimeout(180000);

    // 1. SHIPPER SG hoàn tất đơn ORD-SG-20261218-004 (Chị Hương, giao hôm nay) → tạo nhắc due_date = hôm nay
    await login(page, SHIPPER_USERNAME);
    const orderCard = page.getByTestId("delivery-card-ORD-SG-20261218-004");
    await expect(orderCard).toBeVisible({ timeout: 30000 });
    await orderCard.getByRole("button", { name: "Xác nhận thu tiền & Hoàn tất" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await dialog.getByRole("radio", { name: "Chuyển khoản" }).check();
    await dialog.locator("#collect-payment-amount").fill("65000");
    await dialog.getByRole("button", { name: "Xác nhận thu tiền & Hoàn tất" }).click();
    await expect(dialog).toHaveCount(0, { timeout: 30000 });
    await logout(page);

    // 2. ADMIN mở SCR-15 /cham-soc-khach-hang
    await login(page, ADMIN_USERNAME);
    await page.goto(`${baseUrl}/cham-soc-khach-hang`);
    await expect(
      page.getByRole("heading", { name: "Nhắc gọi khách hàng mua lại" }),
    ).toBeVisible({ timeout: 30000 });

    // Kiểm tra chuỗi request NETWORK khi reload: 1-3 câu gọi API, không lỗi đỏ
    const apiRequests = [];
    const consoleErrors = [];
    page.on("request", (req) => {
      const url = req.url();
      if (url.includes("/api/")) apiRequests.push(url);
    });
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    await page.reload();
    const reloadListPromise = page.waitForResponse(
      (res) => res.url().includes("/api/care-reminders") && res.request().method() === "GET",
    );
    await reloadListPromise;
    await expect(
      page.getByRole("heading", { name: "Nhắc gọi khách hàng mua lại" }),
    ).toBeVisible({ timeout: 30000 });
    expect(apiRequests.length).toBeGreaterThanOrEqual(1);
    expect(apiRequests.length).toBeLessThanOrEqual(3);
    expect(consoleErrors).toHaveLength(0);

    // Đơn hoàn tất hôm nay tạo nhắc với due_date tương lai (+3..7 ngày) → chuyển sang tab "Tất cả" để thấy
    await page.getByRole("button", { name: "Tất cả", exact: true }).click();
    await expect(page.getByText("Chị Hương").first()).toBeVisible({ timeout: 30000 });

    // 3. Kiểm tra nội dung hàng nhắc gọi + liên kết đơn / tạo đơn mới
    const row = page.locator("tbody tr", { hasText: "Chị Hương" }).first();
    await expect(row).toBeVisible();
    await expect(row.getByText("0909444555")).toBeVisible();
    await expect(row.getByText("Chờ gọi")).toBeVisible();
    await expect(row.getByRole("link", { name: /ORD-SG-20261218-004/ })).toBeVisible();
    const createOrderLink = row.getByRole("link", { name: "Tạo đơn mới" });
    await expect(createOrderLink).toHaveAttribute("href", /\/don-hang\/tao\?phone=0909444555/);

    // 4. Bấm Xem lịch sử → modal hiện chi tiết + lịch sử đơn hoàn tất
    const detailResponsePromise = page.waitForResponse(
      (res) => res.url().includes("/api/care-reminders/") && res.request().method() === "GET",
    );
    await row.getByRole("button", { name: "Xem lịch sử" }).click();
    const detailRes = await detailResponsePromise;
    expect(detailRes.status()).toBe(200);
    const modal = page.getByRole("dialog");
    await expect(modal).toBeVisible();
    await expect(modal.getByText("Chi tiết nhắc gọi mua lại")).toBeVisible();
    await expect(modal.getByText("Chị Hương").first()).toBeVisible();
    await modal.getByRole("button", { name: "Đóng" }).click();
    await expect(modal).toHaveCount(0);

    // 5. Trạng thái rỗng khi tìm từ khóa không tồn tại
    await page.locator("#care-reminder-search").fill("khongtontai999");
    await page.getByRole("button", { name: "Tìm kiếm" }).click();
    await expect(
      page.getByRole("heading", { name: "Không tìm thấy nhắc mua lại phù hợp bộ lọc" }),
    ).toBeVisible({ timeout: 30000 });
    await expect(page.getByRole("button", { name: "Xóa bộ lọc" }).last()).toBeVisible();
  });

  test("BRANCH_OPS không thấy menu Chăm sóc khách hàng và gọi thẳng /api/care-reminders nhận 403 AUTH-002", async ({
    page,
  }) => {
    test.setTimeout(120000);

    await login(page, BRANCH_OPS_USERNAME);
    await page.goto(`${baseUrl}/cham-soc-khach-hang`);
    await expect(
      page.getByRole("heading", { name: "Nhắc gọi khách hàng mua lại" }),
    ).toBeVisible({ timeout: 30000 });

    // Không thấy mục menu SCR-15 ở sidebar
    await expect(page.locator('aside a[href="/cham-soc-khach-hang"]')).toHaveCount(0);

    // Gọi thẳng API nhận 403 AUTH-002
    const res = await apiFetch(page, "/care-reminders");
    expect(res.status).toBe(403);
    expect(res.body.code).toBe("AUTH-002");
  });
});
