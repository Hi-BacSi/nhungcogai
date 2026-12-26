import { expect, test } from "@playwright/test";

import { addDaysToYmd, formatLocalDateYmd } from "../../src/api/lib/date-vn.js";
import { startE2eEnvironment } from "./e2e-harness.js";

const ADMIN_USERNAME = "admin@nhungcogai.local";
const PASSWORD = process.env.SEED_DEFAULT_PASSWORD || "MatKhauDev@123";

let envHandle = null;
let baseUrl = "";

async function loginUi(page, username) {
  await page.goto(`${baseUrl}/login`);
  await page.locator("#login-username").fill(username);
  await page.locator("#login-password").fill(PASSWORD);
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"), { timeout: 30000 });
}

function formatDdMmYyyyFromYmd(ymd) {
  const [y, m, d] = ymd.split("-");
  return `${d}/${m}/${y}`;
}

test.describe("Checklist UC-37 — Hiển thị & lọc ngày mua đơn lịch sử", () => {
  test.describe.configure({ mode: "serial" });

  test.beforeAll(async () => {
    test.setTimeout(180000);
    envHandle = await startE2eEnvironment();
    baseUrl = envHandle.baseUrl;
  });

  test.afterAll(async () => {
    if (envHandle) await envHandle.stop();
  });

  test("SCR-05: đơn lịch sử hiện Ngày mua dd/MM/yyyy (không 12:00), lọc theo ngày mua đúng, đơn thường giữ HH:mm dd/MM/yyyy, rỗng có thông báo + đặt lại; 0 lỗi console/network & 1–3 API calls", async ({
    page,
  }) => {
    test.setTimeout(240000);
    const today = formatLocalDateYmd();
    const paidDate10 = addDaysToYmd(today, -10);
    const ymd10 = paidDate10.replace(/-/g, "");
    const paidLabel = formatDdMmYyyyFromYmd(paidDate10);

    await loginUi(page, ADMIN_USERNAME);

    const branchesRes = await page.request.get(`${baseUrl}/api/branches`);
    expect(branchesRes.ok()).toBeTruthy();
    const branchesBody = await branchesRes.json();
    const sg = branchesBody.data.find((b) => b.code === "SG");
    expect(sg).toBeTruthy();

    const productsRes = await page.request.get(`${baseUrl}/api/products/options`);
    expect(productsRes.ok()).toBeTruthy();
    const productsBody = await productsRes.json();
    let product = productsBody.data[0];

    if (!product) {
      const createdProd = await page.request.post(`${baseUrl}/api/products`, {
        data: {
          name: "Sữa chua nếp cẩm E2E UC-37",
          shelf_life_days: 9,
          expiring_soon_days: 2,
          unit_sale_price_vnd: 10000,
          unit_ref_cost_vnd: 5000,
          is_loyalty_eligible: true,
        },
      });
      expect(createdProd.status()).toBe(201);
      const createdProdBody = await createdProd.json();
      const optionsRes2 = await page.request.get(`${baseUrl}/api/products/options`);
      const optionsBody2 = await optionsRes2.json();
      product = optionsBody2.data.find((p) => Number(p.id) === Number(createdProdBody.id));
    }
    expect(product).toBeTruthy();

    const batchRes = await page.request.post(`${baseUrl}/api/batches`, {
      data: {
        branch_id: Number(sg.id),
        product_id: Number(product.id),
        cooked_date: today,
        initial_quantity: 20,
        ingredient_cost_source: "MANUAL",
        ingredient_cost_vnd: 50000,
        funding_source: "EXTERNAL_OUT_OF_POCKET",
      },
    });
    expect(batchRes.status()).toBe(201);

    const normalRes = await page.request.post(`${baseUrl}/api/orders/counter-sales`, {
      data: {
        branch_id: Number(sg.id),
        is_walk_in: true,
        payment_method: "CASH",
        amount_paid_vnd: 10000,
        items: [{ product_id: Number(product.id), paid_quantity: 1 }],
      },
    });
    expect(normalRes.status()).toBe(201);
    const normalOrder = await normalRes.json();

    const histRes = await page.request.post(`${baseUrl}/api/orders/historical`, {
      data: {
        branch_id: Number(sg.id),
        paid_date: paidDate10,
        payment_method: "CASH",
        delivery_method: "SELF_PICKUP",
        is_walk_in: true,
        items: [{ product_id: Number(product.id), paid_quantity: 1 }],
      },
    });
    expect(histRes.status()).toBe(201);
    const histOrder = await histRes.json();
    expect(histOrder.order_code).toMatch(new RegExp(`^ORD-SG-${ymd10}-\\d{3}$`));

    const consoleErrors = [];
    const pageErrors = [];
    const badResponses = [];
    const apiCalls = [];

    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => pageErrors.push(String(err)));
    page.on("response", (res) => {
      const url = res.url();
      if (url.includes("/api/")) {
        apiCalls.push({ url, status: res.status() });
        if (res.status() >= 400) {
          badResponses.push({ url, status: res.status() });
        }
      }
    });

    await page.goto(`${baseUrl}/don-hang`);
    await expect(page.getByRole("heading", { name: "Danh sách Đơn hàng" })).toBeVisible({ timeout: 30000 });

    // Mặc định 7 ngày qua: thấy đơn thường với HH:mm dd/MM/yyyy, KHÔNG thấy đơn lịch sử today - 10
    const normalRow = page.locator("tbody tr").filter({ hasText: normalOrder.order_code });
    await expect(normalRow).toBeVisible({ timeout: 15000 });
    await expect(normalRow).toContainText(/\d{2}:\d{2}\s+\d{2}\/\d{2}\/\d{4}/);
    await expect(page.locator("tbody tr").filter({ hasText: histOrder.order_code })).toHaveCount(0);

    // Tải lại trang: chỉ 1–3 API calls, 0 lỗi console/network
    apiCalls.length = 0;
    consoleErrors.length = 0;
    pageErrors.length = 0;
    badResponses.length = 0;
    await page.reload();
    await expect(page.getByRole("heading", { name: "Danh sách Đơn hàng" })).toBeVisible({ timeout: 30000 });
    await expect(normalRow).toBeVisible({ timeout: 15000 });

    const uniquePaths = new Set(apiCalls.map((c) => new URL(c.url).pathname));
    expect(uniquePaths.size).toBeGreaterThanOrEqual(1);
    expect(uniquePaths.size).toBeLessThanOrEqual(2);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
    expect(badResponses).toEqual([]);

    // Lọc theo ngày mua today - 10: thấy đúng đơn lịch sử với Ngày mua: dd/MM/yyyy, không 12:00, badge Đơn lịch sử
    await page.locator("#filter-from").fill(paidDate10);
    await page.locator("#filter-to").fill(paidDate10);
    await page.getByRole("button", { name: "Lọc", exact: true }).click();

    const histRow = page.locator("tbody tr").filter({ hasText: histOrder.order_code });
    await expect(histRow).toBeVisible({ timeout: 15000 });
    await expect(histRow).toContainText(`Ngày mua: ${paidLabel}`);
    await expect(histRow).not.toContainText("12:00");
    await expect(histRow).toContainText("Đơn lịch sử");
    await expect(page.locator("tbody tr").filter({ hasText: normalOrder.order_code })).toHaveCount(0);

    // Lọc không có đơn → thông báo rỗng tiếng Việt + nút đặt lại bộ lọc
    await page.locator("#filter-q").fill("KHONG_CO_DON_NAO_99999");
    await page.getByRole("button", { name: "Lọc", exact: true }).click();
    await expect(page.getByText("Chưa có đơn hàng nào trong khoảng thời gian đã chọn")).toBeVisible({
      timeout: 15000,
    });
    await expect(page.getByRole("button", { name: "Đặt lại 7 ngày qua", exact: true })).toBeVisible();
  });

  test("Pha 2: ngắt kết nối API khi mở SCR-05 hiện thông báo [APP-000] + nút Thử lại, không trắng trang", async ({
    page,
  }) => {
    test.setTimeout(120000);
    await loginUi(page, ADMIN_USERNAME);

    // Giả lập proxy Next.js trả HTTP 500 khi tiến trình API :3001 tắt (không có JSON mã lỗi).
    await page.route("**/api/orders*", async (route) => {
      await route.fulfill({ status: 500, contentType: "text/plain", body: "Internal Server Error" });
    });

    await page.goto(`${baseUrl}/don-hang`);
    await expect(page.getByRole("heading", { name: "Danh sách Đơn hàng" })).toBeVisible({ timeout: 30000 });
    await expect(page.getByText("[APP-000]").first()).toBeVisible({ timeout: 15000 });
    await expect(page.getByRole("button", { name: "Thử lại", exact: true })).toBeVisible();
  });
});
