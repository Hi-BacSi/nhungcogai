/* global document, getComputedStyle */
import { expect, test } from "@playwright/test";

import { startE2eEnvironment } from "./e2e-harness.js";

let envHandle = null;
let baseUrl = "";

test.describe("Checklist Landing Page công khai — Hướng 1 (Zalo / Hotline)", () => {
  test.describe.configure({ mode: "serial" });

  test.beforeAll(async () => {
    test.setTimeout(120000);
    envHandle = await startE2eEnvironment();
    baseUrl = envHandle.baseUrl;
  });

  test.afterAll(async () => {
    if (envHandle) await envHandle.stop();
  });

  test("Desktop 1280x800 hiển thị đủ 9 phần, đúng 4 điểm đã chốt, không gọi API backend", async ({ page }) => {
    test.setTimeout(120000);
    await page.setViewportSize({ width: 1280, height: 800 });
    const consoleErrors = [];
    const apiRequests = [];
    page.on("console", (msg) => { if (msg.type() === "error") consoleErrors.push(msg.text()); });
    page.on("request", (req) => { if (req.url().includes("/api/")) apiRequests.push(req.url()); });

    await page.goto(`${baseUrl}/`);

    await expect(page).toHaveTitle(/Sữa Chua Nếp Cẩm Những Cô Gái/);
    const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    const wrapperBg = await page.evaluate(() => {
      const el = document.querySelector("main")?.parentElement;
      return el ? getComputedStyle(el).backgroundColor : "";
    });
    expect([bg, wrapperBg]).toContain("rgb(250, 247, 242)");

    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator("h1")).toHaveText("SỮA CHUA NẾP CẨM Ủ MỚI MỖI NGÀY");
    await expect(page.getByText("Cam kết 3 Không").first()).toBeVisible();
    await expect(page.getByText("Tích đủ 5 lần mua — Tặng thêm 2 hũ miễn phí")).toBeVisible();
    await expect(page.getByText("9.000 đ").first()).toBeVisible();
    await expect(page.getByText("45.000 đ").first()).toBeVisible();
    await expect(page.getByText("90.000 đ").first()).toBeVisible();
    await expect(page.getByText("180.000 đ").first()).toBeVisible();
    await expect(page.getByText("209 Đường số 8, Phường 11, Gò Vấp, TPHCM").first()).toBeVisible();
    await expect(page.getByText(/Quy Trình Ủ Mẻ Sữa Chua Nếp Cẩm Sạch/).first()).toBeVisible();

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    expect(overflow).toBe(false);
    expect(consoleErrors).toEqual([]);
    expect(apiRequests).toEqual([]);

    await page.goto(`${baseUrl}/trang-chu`);
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.getByText("Tích đủ 5 lần mua — Tặng thêm 2 hũ miễn phí")).toBeVisible();
  });

  test("Modal Đặt Hàng Nhanh, Form dùng thử và FAQ Accordion hoạt động đúng Hướng 1", async ({ page }) => {
    test.setTimeout(120000);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`${baseUrl}/`);

    const combo20Btn = page.locator("#bang-gia article", { hasText: "Combo 20 Hũ" }).getByRole("button", { name: "ĐẶT HŨ TƯƠI NGAY" });
    await combo20Btn.click();

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(page.locator("#quick-order-pkg")).toHaveValue("combo-20");

    // Gõ ký tự đầu vào ô Tên chưa báo lỗi; rời ô (blur) mới báo lỗi tiếng Việt
    await page.locator("#quick-order-name").fill("M");
    await expect(dialog.locator('[role="alert"]')).toHaveCount(0);
    await page.locator("#quick-order-name").blur();
    await expect(dialog.getByText(/Vui lòng nhập tên của bạn/)).toBeVisible();
    // Gõ ký tự đầu vào ô SĐT chưa báo lỗi SĐT cho tới khi blur/gửi
    await page.locator("#quick-order-phone").fill("0");
    await expect(dialog.getByText(/10 chữ số bắt đầu bằng 0/)).toHaveCount(0);

    // Gửi khi thiếu dữ liệu -> báo lỗi tiếng Việt, giữ nguyên dữ liệu đã gõ
    await page.locator("#quick-order-name").fill("Minh Anh");
    await dialog.getByRole("button", { name: /Gửi đơn & Mở Zalo/ }).click();
    await expect(dialog.getByText(/10 chữ số bắt đầu bằng 0/)).toBeVisible();
    await expect(dialog.getByText(/Vui lòng nhập địa chỉ giao hàng/)).toBeVisible();
    await expect(page.locator("#quick-order-name")).toHaveValue("Minh Anh");

    // Nhập đủ -> hiện ZaloFallbackBox + link Zalo & Hotline
    await page.locator("#quick-order-phone").fill("+84 911 682 786");
    await page.locator("#quick-order-address").fill("209 Đường số 8, P.11, Gò Vấp");
    await dialog.getByRole("button", { name: /Gửi đơn & Mở Zalo/ }).click();

    const status = dialog.getByRole("status");
    await expect(status).toBeVisible();
    await expect(status).toContainText(/Combo 20 Hũ/);
    await expect(status).toContainText(/180\.000 đ/);
    await expect(status).toContainText(/Tên: Minh Anh/);
    await expect(status).toContainText(/0911682786/);
    await expect(status).toContainText(/209 Đường số 8/);
    await expect(status.locator('a[href="https://zalo.me/0911682786"]')).toBeVisible();
    await expect(status.locator('a[href="tel:0911682786"]')).toBeVisible();
    await expect(status.getByRole("button", { name: "Sao chép lại tin nhắn" })).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);

    // FAQ Accordion
    await expect(page.locator("#faq-list")).not.toBeVisible();
    await page.getByRole("button", { name: "Đọc thêm", exact: true }).click();
    await expect(page.locator("#faq-list").getByText(/dùng ngon nhất trong 5 ngày đầu/i)).toBeVisible();
    await page.getByRole("button", { name: "Thu gọn câu hỏi", exact: true }).click();

    // Form dùng thử 2 hũ
    await page.locator("#trial-name").fill("Lan");
    await page.locator("#trial-phone").fill("0912682786");
    await page.locator("#trial-address").fill("Quận 1, TPHCM");
    await page.getByRole("button", { name: "NHẬN ƯU ĐÃI DÙNG THỬ", exact: true }).click();
    await expect(page.locator("#uu-dai-dung-thu").getByRole("status")).toContainText("Ưu đãi dùng thử 2 hũ");
  });

  test("Mobile 390x844 không tràn ngang, vùng chạm >= 44px, input >= 16px", async ({ page }) => {
    test.setTimeout(120000);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${baseUrl}/`);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    expect(overflow).toBe(false);

    const ctaBoxes = await page.evaluate(() => {
      const buttons = Array.from(document.querySelectorAll('button[class*="ncg-touch-target"], a[class*="ncg-touch-target"]'))
        .filter((el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden");
      return buttons.map((el) => {
        const r = el.getBoundingClientRect();
        return { w: r.width, h: r.height };
      });
    });
    expect(ctaBoxes.length).toBeGreaterThanOrEqual(5);
    for (const box of ctaBoxes) {
      expect(box.w).toBeGreaterThanOrEqual(43.5);
      expect(box.h).toBeGreaterThanOrEqual(43.5);
    }

    // Khoảng cách giữa 2 nút CTA cạnh nhau ở MobileStickyBar >= 8px
    const gap = await page.evaluate(() => {
      const bar = document.querySelector(".fixed.bottom-0");
      if (!bar) return 99;
      const kids = Array.from(bar.children);
      if (kids.length < 2) return 99;
      const a = kids[0].getBoundingClientRect();
      const b = kids[1].getBoundingClientRect();
      return b.left - a.right;
    });
    expect(gap).toBeGreaterThanOrEqual(7.5);

    // Input trong Modal tối thiểu 16px để iOS không tự zoom
    await page.locator("header").getByRole("button", { name: "ĐẶT HŨ TƯƠI NGAY" }).click();
    const fontSize = await page.locator("#quick-order-name").evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    expect(fontSize).toBeGreaterThanOrEqual(16);
  });

  test("Host app.* vẫn chuyển hướng về /login trên trang gốc", async ({ request }) => {
    test.setTimeout(120000);
    const res = await request.get(`${baseUrl}/`, {
      headers: { host: "app.nhungcogai.com" },
      maxRedirects: 0,
    });
    expect(res.status()).toBe(307);
    expect(res.headers()["location"]).toBe("/login");
  });
});
