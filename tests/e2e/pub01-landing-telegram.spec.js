import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";

import { startE2eEnvironment } from "./e2e-harness.js";

let envHandle = null;
let baseUrl = "";

function collectStaticBundleText(dir) {
  if (!fs.existsSync(dir)) return "";
  let combined = "";
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) combined += collectStaticBundleText(fullPath);
    else if (/\.(js|json|html|txt)$/.test(entry.name)) {
      combined += fs.readFileSync(fullPath, "utf8");
    }
  }
  return combined;
}

test.describe("PUB-01 · Nâng cấp Mức 2 — Gửi đơn qua Telegram Bot trên Landing Page", () => {
  test.describe.configure({ mode: "serial" });

  test.beforeAll(async () => {
    test.setTimeout(180000);
    envHandle = await startE2eEnvironment();
    baseUrl = envHandle.baseUrl;
  });

  test.afterAll(async () => {
    if (envHandle) await envHandle.stop();
  });

  test("Tải trang 0 lỗi Console/Network & 0 request /api/, gửi đơn thành công, khóa nút chống bấm đúp", async ({ page }) => {
    test.setTimeout(180000);
    const consoleErrors = [];
    const failedResponses = [];
    const apiRequestsOnLoad = [];
    let postCount = 0;

    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("response", (res) => {
      if (res.status() >= 400) failedResponses.push(`${res.status()} ${res.url()}`);
    });
    page.on("request", (req) => {
      if (req.url().includes("/api/")) apiRequestsOnLoad.push(`${req.method()} ${req.url()}`);
      if (req.method() === "POST" && req.url().includes("/api/public/landing-orders")) postCount++;
    });

    await page.route("**/api/public/landing-orders", async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 400));
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          sent: true,
          message: "Đã gửi đơn đến bộ phận tiếp nhận! Nhân sự sẽ gọi xác nhận trong ít phút.",
        }),
      });
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`${baseUrl}/`);
    await expect(page.locator("h1")).toHaveText("Những Cô Gái - Sữa Chua Nếp Cẩm");
    expect(apiRequestsOnLoad).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(failedResponses).toEqual([]);

    await page.locator("header").getByRole("button", { name: "ĐẶT HÀNG NGAY" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();

    await page.locator("#quick-order-pkg").selectOption("combo-20");
    await page.locator("#quick-order-method").selectOption("pickup-sg");
    await page.locator("#quick-order-name").fill("Minh Anh");
    await page.locator("#quick-order-phone").fill("0911682786");

    const submitBtn = dialog.getByRole("button", { name: "Gửi đơn đặt hàng" });
    await submitBtn.click();
    await expect(dialog.getByRole("button", { name: "Đang gửi đơn..." })).toBeDisabled();
    await dialog.getByRole("button", { name: "Đang gửi đơn..." }).dispatchEvent("click");

    const status = dialog.getByRole("status");
    await expect(status).toContainText("Đã gửi đơn đến bộ phận tiếp nhận!");
    await expect(status).toContainText(/Thành 23 hũ/);
    await expect(status).toContainText(/180\.000 đ/);
    await expect(status.locator('a[href="https://zalo.me/0911682786"]')).toBeVisible();
    await expect(status.locator('a[href="tel:0911682786"]')).toBeVisible();
    expect(postCount).toBe(1);
    expect(consoleErrors).toEqual([]);
  });

  test("Giả lập lỗi 503 Telegram: không trắng trang, hiện thông báo tiếng Việt, giữ nguyên dữ liệu form và vẫn có ZaloFallbackBox", async ({ page }) => {
    test.setTimeout(180000);
    await page.route("**/api/public/landing-orders", async (route) => {
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({
          code: "APP-000",
          message:
            "Không gửi được thông báo tự động lúc này. Vui lòng sao chép đơn bên dưới gửi Zalo hoặc gọi 0911 682 786.",
          details: [],
        }),
      });
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`${baseUrl}/`);
    await page.locator("#bang-gia article", { hasText: "Combo 10 hũ" }).getByRole("button", { name: "ĐẶT HÀNG NGAY" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();

    await page.locator("#quick-order-pkg").selectOption("combo-10");
    await page.locator("#quick-order-method").selectOption("delivery");
    await page.locator("#quick-order-name").fill("Lan Nguyễn");
    await page.locator("#quick-order-phone").fill("0912682786");
    await page.locator("#quick-order-address").fill("40 Phan Đăng Lưu, P.1, Bảo Lộc");

    await dialog.getByRole("button", { name: "Gửi đơn đặt hàng" }).click();

    const alertBox = dialog.getByRole("alert");
    await expect(alertBox).toContainText("Chưa gửi được thông báo tự động");
    await expect(alertBox).toContainText("Không gửi được thông báo tự động lúc này.");
    await expect(alertBox).toContainText("Combo 10 hũ");
    await expect(alertBox.locator('a[href="https://zalo.me/0911682786"]')).toBeVisible();
    await expect(alertBox.locator('a[href="tel:0911682786"]')).toBeVisible();

    // Dữ liệu khách đã nhập phải được giữ nguyên
    await expect(page.locator("#quick-order-pkg")).toHaveValue("combo-10");
    await expect(page.locator("#quick-order-method")).toHaveValue("delivery");
    await expect(page.locator("#quick-order-name")).toHaveValue("Lan Nguyễn");
    await expect(page.locator("#quick-order-phone")).toHaveValue("0912682786");
    await expect(page.locator("#quick-order-address")).toHaveValue("40 Phan Đăng Lưu, P.1, Bảo Lộc");
  });

  test("Giả lập lỗi 429 vượt ngưỡng: hiện thông báo tiếng Việt, giữ dữ liệu form và vẫn hiển thị ZaloFallbackBox", async ({ page }) => {
    test.setTimeout(180000);
    await page.route("**/api/public/landing-orders", async (route) => {
      await route.fulfill({
        status: 429,
        headers: { "Retry-After": "600" },
        contentType: "application/json",
        body: JSON.stringify({
          code: "APP-003",
          message:
            "Bạn gửi quá nhiều yêu cầu trong thời gian ngắn. Vui lòng đợi ít phút hoặc nhắn trực tiếp Zalo / gọi 0911 682 786.",
          details: [],
        }),
      });
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`${baseUrl}/`);
    await page.locator("header").getByRole("button", { name: "ĐẶT HÀNG NGAY" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();

    await page.locator("#quick-order-name").fill("Bảo Trâm");
    await page.locator("#quick-order-phone").fill("0913682786");
    await page.locator("#quick-order-address").fill("209 Đường số 8, P.11, Gò Vấp");
    await dialog.getByRole("button", { name: "Gửi đơn đặt hàng" }).click();

    const alertBox = dialog.getByRole("alert");
    await expect(alertBox).toContainText("Bạn gửi quá nhiều yêu cầu trong thời gian ngắn.");
    await expect(alertBox.locator('a[href="https://zalo.me/0911682786"]')).toBeVisible();
    await expect(page.locator("#quick-order-name")).toHaveValue("Bảo Trâm");
    await expect(page.locator("#quick-order-phone")).toHaveValue("0913682786");
    await expect(page.locator("#quick-order-address")).toHaveValue("209 Đường số 8, P.11, Gò Vấp");
  });

  test("Bundle client và HTML công khai không chứa TELEGRAM_BOT_TOKEN hay TELEGRAM_CHAT_ID", async ({ request }) => {
    test.setTimeout(120000);
    for (const routePath of ["/", "/trang-chu"]) {
      const html = await (await request.get(`${baseUrl}${routePath}`)).text();
      expect(html).not.toContain("TELEGRAM_BOT_TOKEN");
      expect(html).not.toContain("TELEGRAM_CHAT_ID");
    }
    const staticDir = path.resolve(process.cwd(), "src/web/.next/static");
    const bundle = collectStaticBundleText(staticDir);
    expect(bundle).not.toContain("TELEGRAM_BOT_TOKEN");
    expect(bundle).not.toContain("TELEGRAM_CHAT_ID");
  });
});
