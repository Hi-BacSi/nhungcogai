/* global document, getComputedStyle */
import { expect, test } from "@playwright/test";

import { startE2eEnvironment } from "./e2e-harness.js";

let envHandle = null;
let baseUrl = "";

test.describe("Checklist Landing Page v7 — NerdWallet + SEO/GEO + Zalo/Hotline", () => {
  test.describe.configure({ mode: "serial" });

  test.beforeAll(async () => {
    test.setTimeout(120000);
    envHandle = await startE2eEnvironment();
    baseUrl = envHandle.baseUrl;
  });

  test.afterAll(async () => {
    if (envHandle) await envHandle.stop();
  });

  test("Desktop 1280x800 đủ 9 phần, ảnh thật, SEO/GEO, 0 gọi API backend", async ({ page, request }) => {
    test.setTimeout(120000);
    await page.setViewportSize({ width: 1280, height: 800 });
    const consoleErrors = [];
    const apiRequests = [];
    page.on("console", (msg) => { if (msg.type() === "error") consoleErrors.push(msg.text()); });
    page.on("request", (req) => { if (req.url().includes("/api/")) apiRequests.push(req.url()); });

    await page.goto(`${baseUrl}/`);
    await expect(page).toHaveTitle(/Những Cô Gái - Sữa Chua Nếp Cẩm/);
    const wrapperBg = await page.evaluate(() => {
      const el = document.querySelector("main")?.parentElement;
      return el ? getComputedStyle(el).backgroundColor : "";
    });
    expect(wrapperBg).toBe("rgb(250, 247, 242)");
    await expect(page.locator("header nav")).toHaveCount(0);
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator("h1")).toHaveText("Những Cô Gái - Sữa Chua Nếp Cẩm");
    await expect(page.getByText("TPHCM (Gò Vấp) & Bảo Lộc").first()).toBeVisible();
    await expect(page.getByText("Tích đủ 5 lần mua — Tặng thêm 2 hũ miễn phí")).toBeVisible();
    await expect(page.getByText("Freeship từ 10 hũ trong bán kính 2km").first()).toBeVisible();
    await expect(page.getByText("9.000 đ").first()).toBeVisible();
    await expect(page.getByText("45.000 đ").first()).toBeVisible();
    await expect(page.getByText("90.000 đ").first()).toBeVisible();
    await expect(page.getByText("180.000 đ").first()).toBeVisible();
    await expect(page.getByText("209 Đường số 8, Phường 11, Gò Vấp, TPHCM").first()).toBeVisible();
    await expect(page.getByText("40 Phan Đăng Lưu, Phường 1, Bảo Lộc").first()).toBeVisible();
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://nhungcogai.com");
    await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(1);
    const jsonLd = await page.locator('script[type="application/ld+json"]').textContent();
    expect(jsonLd).toContain("FAQPage");
    expect(jsonLd).toContain("FoodEstablishment");
    expect(jsonLd).toContain("InStock");
    expect(jsonLd).toContain('"@type":"Offer"');

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    expect(overflow).toBe(false);

    const imgs = page.locator("main img");
    await expect(imgs).toHaveCount(15);
    const imgCount = await imgs.count();
    for (let i = 0; i < imgCount; i += 1) {
      const img = imgs.nth(i);
      await img.scrollIntoViewIfNeeded();
      await expect
        .poll(async () => img.evaluate((el) => el.complete && el.naturalWidth > 0), { timeout: 15000 })
        .toBe(true);
      const alt = (await img.getAttribute("alt"))?.trim() ?? "";
      expect(alt.length).toBeGreaterThan(5);
    }
    const overflowAfterScroll = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    expect(overflowAfterScroll).toBe(false);
    expect(consoleErrors).toEqual([]);
    expect(apiRequests).toEqual([]);

    for (const p of ["/trang-chu", "/robots.txt", "/sitemap.xml", "/llms.txt"]) {
      const res = await request.get(`${baseUrl}${p}`);
      expect(res.status()).toBe(200);
    }

    // HTML thô không chạy JS: đủ 4 câu FAQ, bảng thông số, mốc cập nhật, robots AI, sitemap canonical, login noindex
    const rawHtml = await (await request.get(`${baseUrl}/`)).text();
    expect(rawHtml).toContain("Sữa chua không chất bảo quản để được bao lâu?");
    expect(rawHtml).toContain("Sữa chua nếp cẩm Những Cô Gái không dùng chất bảo quản có hạn sử dụng 9 ngày");
    expect(rawHtml).toContain("Nguyên liệu nấu mỗi ngày gồm những gì?");
    expect(rawHtml).toContain("Giao hàng đảm bảo độ lạnh ra sao?");
    expect(rawHtml).toContain("Mua trực tiếp ở đâu?");
    expect(rawHtml).toContain("Cập nhật: 12/2026");
    expect(rawHtml).toContain("Hạn sử dụng &amp; Bảo quản");

    const robotsTxt = await (await request.get(`${baseUrl}/robots.txt`)).text();
    for (const bot of ["Googlebot", "OAI-SearchBot", "ChatGPT-User", "GPTBot", "PerplexityBot", "Perplexity-User", "Claude-SearchBot", "ClaudeBot", "Google-Extended"]) {
      expect(robotsTxt).toContain(bot);
    }
    expect(robotsTxt).toContain("Disallow: /login");
    expect(robotsTxt).toContain("Disallow: /api/");
    expect(robotsTxt).toContain("Sitemap: https://nhungcogai.com/sitemap.xml");

    const sitemapXml = await (await request.get(`${baseUrl}/sitemap.xml`)).text();
    expect(sitemapXml).toContain("https://nhungcogai.com/");
    expect(sitemapXml).not.toContain("trang-chu");

    const loginHtml = await (await request.get(`${baseUrl}/login`)).text();
    expect(loginHtml).toContain("noindex");

    const llms = await (await request.get(`${baseUrl}/llms.txt`)).text();
    expect(llms).toContain("KHACHMOI");
    expect(llms).toContain("Tặng thêm 2 hũ miễn phí");
    expect(llms).toContain("Cập nhật:** 12/2026");
  });

  test("Modal đặt hàng (giao lạnh / nhận tại quầy), Pop-up & Banner Cẩm nang KHACHMOI, FAQ 9 ngày", async ({ page }) => {
    test.setTimeout(120000);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.route("**/api/public/landing-orders", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          sent: true,
          message: "Đã gửi đơn đến bộ phận tiếp nhận! Nhân sự sẽ gọi xác nhận trong ít phút.",
        }),
      });
    });
    await page.goto(`${baseUrl}/`);

    await page.locator("#bang-gia article", { hasText: "Combo 20 hũ" }).getByRole("button", { name: "ĐẶT HÀNG NGAY" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(page.locator("#quick-order-pkg")).toHaveValue("combo-20");

    // Gõ ký tự đầu chưa báo lỗi; blur mới báo
    await page.locator("#quick-order-name").fill("M");
    await expect(dialog.locator('[role="alert"]')).toHaveCount(0);
    await page.locator("#quick-order-name").blur();
    await expect(dialog.getByText(/Vui lòng nhập tên của bạn/)).toBeVisible();

    // Chọn nhận tại quầy Bảo Lộc -> ẩn ô địa chỉ
    await page.locator("#quick-order-method").selectOption("pickup-bl");
    await expect(page.locator("#quick-order-address")).toHaveCount(0);
    await page.locator("#quick-order-method").selectOption("delivery");
    await expect(page.locator("#quick-order-address")).toBeVisible();

    await page.locator("#quick-order-name").fill("Minh Anh");
    await page.locator("#quick-order-phone").fill("+84 911 682 786");
    await page.locator("#quick-order-address").fill("209 Đường số 8, P.11, Gò Vấp");
    await dialog.getByRole("button", { name: /Gửi đơn đặt hàng/ }).click();
    const status = dialog.getByRole("status");
    await expect(status).toContainText(/Thành 23 hũ/);
    await expect(status).toContainText(/180\.000 đ/);
    await expect(status.locator('a[href="https://zalo.me/0911682786"]')).toBeVisible();
    await expect(status.locator('a[href="tel:0911682786"]')).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);

    // Pop-up Cẩm nang PDF từ link dưới Hero
    await page.getByRole("button", { name: /Hoặc nhận miễn phí Cẩm nang/ }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.locator("#modal-lead-name").fill("Lan");
    await page.locator("#modal-lead-phone").fill("0912682786");
    await page.getByRole("dialog").getByRole("button", { name: "NHẬN CẨM NANG MIỄN PHÍ" }).click();
    await expect(page.getByRole("dialog").getByRole("status")).toContainText("KHACHMOI");
    await page.keyboard.press("Escape");

    // FAQ Accordion — nội dung đã có sẵn trong HTML thô, nút Đọc thêm chỉ hiện lên
    await page.getByRole("button", { name: "Đọc thêm", exact: true }).click();
    await expect(page.locator("#faq-list").getByText(/hạn sử dụng 9 ngày.*dùng ngon nhất trong 5 ngày đầu/i)).toBeVisible();
    await page.getByRole("button", { name: "Thu gọn câu hỏi", exact: true }).click();
    await expect(page.locator("#faq-list")).toBeHidden();
  });

  test("Mobile 390x844 không tràn ngang, vùng chạm >= 44px, khoảng cách >= 8px, input >= 16px", async ({ page }) => {
    test.setTimeout(120000);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${baseUrl}/`);
    expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false);

    const mobileImgs = page.locator("main img");
    const mobileImgCount = await mobileImgs.count();
    for (let i = 0; i < mobileImgCount; i += 1) {
      const img = mobileImgs.nth(i);
      await img.scrollIntoViewIfNeeded();
      await expect
        .poll(async () => img.evaluate((el) => el.complete && el.naturalWidth > 0), { timeout: 15000 })
        .toBe(true);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false);

    const ctaBoxes = await page.evaluate(() =>
      Array.from(document.querySelectorAll('button[class*="ncg-touch-target"], a[class*="ncg-touch-target"]'))
        .filter((el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden")
        .map((el) => ({ w: el.getBoundingClientRect().width, h: el.getBoundingClientRect().height })),
    );
    expect(ctaBoxes.length).toBeGreaterThanOrEqual(5);
    for (const box of ctaBoxes) {
      expect(box.w).toBeGreaterThanOrEqual(43.5);
      expect(box.h).toBeGreaterThanOrEqual(43.5);
    }

    const gap = await page.evaluate(() => {
      const bar = document.querySelector(".fixed.bottom-0");
      if (!bar || bar.children.length < 2) return 99;
      return bar.children[1].getBoundingClientRect().left - bar.children[0].getBoundingClientRect().right;
    });
    expect(gap).toBeGreaterThanOrEqual(7.5);

    await page.locator("header").getByRole("button", { name: "ĐẶT HÀNG NGAY" }).click();
    const fontSize = await page.locator("#quick-order-name").evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    expect(fontSize).toBeGreaterThanOrEqual(16);
  });

  test("Host app.* vẫn chuyển hướng 307 về /login", async ({ request }) => {
    test.setTimeout(120000);
    const res = await request.get(`${baseUrl}/`, { headers: { host: "app.nhungcogai.com" }, maxRedirects: 0 });
    expect(res.status()).toBe(307);
    expect(res.headers()["location"]).toBe("/login");
  });
});
