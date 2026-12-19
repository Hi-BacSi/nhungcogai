import { expect, test } from "@playwright/test";

import { startE2eEnvironment } from "./e2e-harness.js";

/**
 * Checklist Cổng 4 — Một vòng bán hàng sống còn liên hoàn trên dữ liệu thật:
 *
 *   Đăng nhập (UC-01)
 *     → Nhập mẻ nấu (UC-04)
 *     → Kiểm tra tồn FEFO (UC-06)
 *     → Tạo đơn (UC-09)
 *     → Soạn & xuất FEFO + Giao (UC-14)
 *     → Thu tiền & Tích điểm (UC-16)
 *     → Xem & xuất Báo cáo Lãi lỗ (UC-32)
 *
 * Khác các bộ `ucXX-*.spec.js` (mỗi bộ chỉ kiểm 1 use case và dùng dữ liệu seed
 * có sẵn), bộ này chạy **liên hoàn**: chứng từ của bước trước là đầu vào của bước
 * sau, và kết quả cuối được đối chiếu chéo với báo cáo lãi lỗ (delta doanh thu /
 * giá vốn / lãi ròng) để chứng minh 8 use case khớp số với nhau.
 */

const ACCOUNTANT_USERNAME = "ketoan@nhungcogai.local";
const BRANCH_OPS_USERNAME = "bep.sg@nhungcogai.local";
const SALE_USERNAME = "sale.sg@nhungcogai.local";
const SHIPPER_USERNAME = "shipper.sg@nhungcogai.local";
const VALID_PASSWORD = process.env.SEED_DEFAULT_PASSWORD || "MatKhauDev@123";

const MAIN_PRODUCT_LABEL = "Sữa chua nếp cẩm";

// Khách MỚI hoàn toàn (không có trong seed 001–003) để không đụng luật
// `BIZ-011` (trùng đơn chờ soạn trong ngày) và không đụng thẻ tích điểm sẵn có.
const NEW_CUSTOMER_PHONE = "0909888777";
const NEW_CUSTOMER_NAME = "Khách E2E Liên Hoàn";
const NEW_CUSTOMER_ADDRESS = "123 Hai Bà Trưng, Quận 1, TP. Hồ Chí Minh";

const BATCH_QUANTITY = 10;
const BATCH_INGREDIENT_COST_VND = 40000; // 4.000 đ/hộp — trong ngưỡng ±50% định mức 4.500 đ

let envHandle = null;
let baseUrl = "";
let apiUrl = "";

/** Số liệu mốc trước khi bán — dùng để tính delta ở bước UC-32. */
let baselinePnl = null;
/** Lô mẻ nấu vừa tạo ở UC-04. */
let createdBatchCode = "";
/** Giá vốn/hộp theo `batch_code`, đọc từ `GET /api/inventory/batches`. */
const unitCostByBatchCode = new Map();
let availableBeforeOrder = 0;
/** Đơn vừa tạo ở UC-09. */
let orderId = "";
let orderCode = "";

/** Ngày hôm nay `YYYY-MM-DD` theo giờ Việt Nam (UTC+7). */
function todayVnYmd() {
  return new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
}

/** Ngày đầu tháng hiện tại `YYYY-MM-DD` theo giờ Việt Nam (UTC+7). */
function firstDayOfMonthVnYmd() {
  return `${todayVnYmd().slice(0, 8)}01`;
}

/** Định dạng tiền y như `MoneyText` (`Intl.NumberFormat("vi-VN")` + ` đ`). */
function vnd(amount) {
  return `${new Intl.NumberFormat("vi-VN").format(Math.round(Number(amount) || 0))} đ`;
}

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

/** Gọi API bằng cookie của phiên trình duyệt hiện tại. */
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

/** Đọc báo cáo lãi lỗ kỳ "đầu tháng → hôm nay" (mặc định của `GET /api/reports/pnl`). */
async function fetchPnl(page) {
  const res = await apiFetch(
    page,
    `/reports/pnl?from=${firstDayOfMonthVnYmd()}&to=${todayVnYmd()}`,
  );
  expect(res.status, `GET /api/reports/pnl phải trả 200, nhận ${res.status}`).toBe(200);
  return res.body;
}

/** Mở `/ton-kho` và chờ KPI tồn khả dụng hiển thị. */
async function openInventory(page) {
  await page.goto(`${baseUrl}/ton-kho`);
  await expect(
    page.getByRole("heading", { name: "Tồn kho Tủ lạnh (FEFO)" }),
  ).toBeVisible({ timeout: 30000 });
  const kpi = page.getByTestId("kpi-available-value");
  await expect(kpi).toBeVisible({ timeout: 30000 });
  return kpi;
}

test.describe("Checklist Cổng 4 — Một vòng bán hàng liên hoàn 8 UC Must", () => {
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

  test("Bước 0 — UC-01/UC-32: Kế toán đăng nhập, chốt số liệu P&L mốc trước khi bán", async ({
    page,
  }) => {
    test.setTimeout(120000);

    await login(page, ACCOUNTANT_USERNAME);
    await page.waitForURL((url) => !url.pathname.startsWith("/login"), { timeout: 30000 });

    baselinePnl = await fetchPnl(page);

    // Kỳ báo cáo mặc định = đầu tháng → hôm nay (Asia/Ho_Chi_Minh).
    expect(baselinePnl.period.from).toBe(firstDayOfMonthVnYmd());
    expect(baselinePnl.period.to).toBe(todayVnYmd());

    // Đủ 3 khối số liệu + cảnh báo E4 luôn hiện (chi phí Bản sau chưa có).
    expect(baselinePnl.branches).toHaveProperty("SG");
    expect(baselinePnl.branches).toHaveProperty("BL");
    expect(baselinePnl.total).toBeTruthy();
    expect(baselinePnl.warnings.map((w) => w.code)).toContain("E4");

    for (const block of [baselinePnl.branches.SG, baselinePnl.branches.BL, baselinePnl.total]) {
      expect(Number.isInteger(block.actual_revenue_vnd)).toBe(true);
      expect(Number.isInteger(block.cogs_vnd)).toBe(true);
      // Lãi ròng = Doanh thu thực thu − (Giá vốn + hao hụt + vận hành + marketing).
      expect(block.net_profit_vnd).toBe(
        block.actual_revenue_vnd -
          block.cogs_vnd -
          block.wastage_cost_vnd -
          block.operating_cost_vnd -
          block.marketing_cost_vnd,
      );
    }

    await logout(page);
  });

  test("Bước A — UC-04: Bếp Sài Gòn nhập mẻ nấu 10 hộp / 40.000 đ và lô mới vào tủ FEFO", async ({
    page,
  }) => {
    test.setTimeout(150000);

    await login(page, BRANCH_OPS_USERNAME);
    await page.goto(`${baseUrl}/me-nau`);
    await expect(
      page.getByRole("heading", { name: "Ghi nhận Mẻ nấu & Nhập lô" }),
    ).toBeVisible({ timeout: 30000 });

    // Chi nhánh bị khóa cứng theo phiên của Bếp Sài Gòn.
    await expect(page.locator("#batch-branch-id")).toBeDisabled();

    // Chọn đúng sản phẩm gốc (select mặc định rỗng nên phải chọn tường minh).
    const productSelect = page.locator("#batch-product-id");
    const productOptionValue = await productSelect
      .locator("option", { hasText: MAIN_PRODUCT_LABEL })
      .first()
      .getAttribute("value");
    expect(productOptionValue, "Không tìm thấy sản phẩm gốc trong ô chọn").toBeTruthy();
    await productSelect.selectOption(productOptionValue);

    await page.locator("#batch-initial-quantity").fill(String(BATCH_QUANTITY));
    await page.locator("#batch-ingredient-cost").fill(String(BATCH_INGREDIENT_COST_VND));

    // 40.000 ÷ 10 = 4.000 đ/hộp (lệch 11% so với định mức 4.500 đ → KHÔNG kích hoạt E5).
    await expect(page.locator("#batch-preview")).toContainText("4.000 đ");

    await page.getByRole("button", { name: "Lưu mẻ nấu & Nhập tủ" }).click();

    const successAlert = appAlerts(page).filter({ hasText: "Đã tạo lô" });
    await expect(successAlert).toBeVisible({ timeout: 30000 });
    const alertText = await successAlert.innerText();

    const codeMatch = alertText.match(/SG-\d{8}-\d{2}/);
    expect(codeMatch, `Không đọc được mã lô từ thông báo: ${alertText}`).not.toBeNull();
    createdBatchCode = codeMatch[0];
    expect(alertText).toContain("4.000 đ/hộp");

    // Dòng lô mới xuất hiện trong lịch sử mẻ nấu.
    await expect(page.locator("tbody tr", { hasText: createdBatchCode })).toBeVisible({
      timeout: 30000,
    });

    // Đối chiếu API: đúng 1 lô mang mã vừa tạo, 10 hộp, giá vốn 4.000 đ/hộp.
    const apiRes = await apiFetch(page, `/batches?q=${createdBatchCode}&limit=10`);
    expect(apiRes.status).toBe(200);
    const found = apiRes.body.data.filter((row) => row.batch_code === createdBatchCode);
    expect(found).toHaveLength(1);
    expect(found[0].initial_quantity).toBe(BATCH_QUANTITY);
    expect(found[0].remaining_quantity).toBe(BATCH_QUANTITY);
    expect(found[0].unit_actual_cost_vnd).toBe(4000);

    await logout(page);
  });

  test("Bước B — UC-06: Tồn khả dụng tăng 103 → 113 hộp và lô mới xếp cuối FEFO", async ({
    page,
  }) => {
    test.setTimeout(150000);

    expect(createdBatchCode).not.toBe("");

    await login(page, BRANCH_OPS_USERNAME);
    const kpi = await openInventory(page);

    availableBeforeOrder = 113;
    await expect(kpi).toHaveText(`${availableBeforeOrder} hộp`, { timeout: 30000 });

    const rows = page.locator('tbody tr[data-testid^="inventory-row-"]');
    await expect(rows).toHaveCount(5, { timeout: 30000 });
    await expect(page.locator(`[data-testid="inventory-row-${createdBatchCode}"]`)).toBeVisible({
      timeout: 30000,
    });

    // Thứ tự FEFO: lô hạn gần nhất lên đầu; lô vừa nấu (hạn xa nhất) xuống cuối.
    const codes = await rows.evaluateAll((els) =>
      els.map((el) => el.getAttribute("data-testid")?.replace("inventory-row-", "")),
    );
    expect(codes[codes.length - 1]).toBe(createdBatchCode);

    // Lưu bảng giá vốn/hộp theo mã lô để tính COGS khớp báo cáo ở Bước F.
    const invRes = await apiFetch(page, "/inventory/batches?limit=100");
    expect(invRes.status).toBe(200);
    for (const row of invRes.body.data) {
      unitCostByBatchCode.set(row.batch_code, row.unit_actual_cost_vnd);
    }
    expect(unitCostByBatchCode.size).toBeGreaterThan(0);
    expect(unitCostByBatchCode.get(createdBatchCode)).toBe(4000);

    await logout(page);
  });

  test("Bước C — UC-09: Sale tạo đơn Combo 5 cho khách mới, đơn vào Chờ soạn", async ({
    page,
  }) => {
    test.setTimeout(150000);

    await login(page, SALE_USERNAME);
    await expect(page.getByRole("heading", { name: "Danh sách Đơn hàng" })).toBeVisible({
      timeout: 30000,
    });

    await page.getByRole("button", { name: "+ Tạo đơn mới" }).click();
    await expect(page).toHaveURL(/\/don-hang\/tao$/, { timeout: 30000 });

    await page.locator("#order-customer-phone").fill(NEW_CUSTOMER_PHONE);
    await page.locator("#order-customer-name").fill(NEW_CUSTOMER_NAME);
    await page.locator("#order-delivery-address").fill(NEW_CUSTOMER_ADDRESS);

    // Chọn Combo 5 hũ (45.000 đ) — tra động id combo, không hardcode theo seed.
    const comboSelect = page.locator("#line-combo-0");
    const comboOption = comboSelect.locator("option", { hasText: "Combo 5" }).first();
    await expect(comboOption).toHaveCount(1);
    const comboValue = await comboOption.getAttribute("value");
    expect(comboValue).toBeTruthy();
    await comboSelect.selectOption(comboValue);

    await expect(page.locator("#line-qty-0")).toHaveValue("1");

    await page.getByRole("button", { name: "Tạo đơn hàng" }).click();
    await page.waitForURL(/\/don-hang\/\d+$/, { timeout: 30000 });

    orderId = page.url().split("/").pop();
    expect(orderId).toMatch(/^\d+$/);

    const heading = page.getByRole("heading", { name: /Đơn hàng #ORD-SG-/ });
    await expect(heading).toBeVisible({ timeout: 30000 });
    const headingText = await heading.innerText();
    const codeMatch = headingText.match(/ORD-SG-\d{8}-\d{3}/);
    expect(codeMatch, `Không đọc được mã đơn từ tiêu đề: ${headingText}`).not.toBeNull();
    orderCode = codeMatch[0];

    await expect(page.getByText("Khối A: Thông tin đơn & Khách hàng")).toBeVisible();
    await expect(page.getByText("Chờ soạn").first()).toBeVisible({ timeout: 30000 });

    await logout(page);
  });

  test("Bước D — UC-14: Bếp nhận soạn, xuất FEFO 5 hũ, đơn Sẵn sàng giao, tồn 108 hộp", async ({
    page,
  }) => {
    test.setTimeout(180000);

    expect(orderId).not.toBe("");

    await login(page, BRANCH_OPS_USERNAME);
    await page.goto(`${baseUrl}/don-hang/${orderId}`);
    await expect(page.getByRole("heading", { name: `Đơn hàng #${orderCode}` })).toBeVisible({
      timeout: 30000,
    });

    // WAITING_PREP → PREPARING (giữ đơn chống 2 người soạn trùng).
    await page.getByRole("button", { name: "Nhận soạn đơn" }).click();
    await expect(
      appAlerts(page).filter({ hasText: "Đã nhận soạn đơn" }),
    ).toBeVisible({ timeout: 30000 });

    // Đề xuất FEFO hiện ra với 5 hũ cần xuất (Combo 5).
    await expect(page.getByText("Đề xuất xuất lô FEFO")).toBeVisible({ timeout: 30000 });

    await page.locator("#prep-delivery-method").selectOption("INTERNAL_BIKE");
    await page.locator("#prep-shipper").selectOption({ label: "Phạm Gia Huy" });

    await page.getByRole("button", { name: /Xác nhận xuất FEFO/ }).click();
    await expect(
      appAlerts(page).filter({ hasText: "Đã xuất FEFO 5 hũ" }),
    ).toBeVisible({ timeout: 30000 });
    await expect(page.getByText("Sẵn sàng giao").first()).toBeVisible({ timeout: 30000 });

    // Khối C ghi lịch sử xuất lô đúng chiều OUTBOUND.
    const blockC = page.locator("section", { hasText: "Khối C: Lịch sử xuất lô FEFO" });
    await expect(blockC.getByText("Xuất tủ")).toBeVisible({ timeout: 30000 });
    await expect(
      blockC.locator("td", { hasText: /^SG-\d{8}-\d{2}$/ }).first(),
    ).toBeVisible();

    // Tồn tủ giảm đúng 113 → 108 hộp.
    const kpi = await openInventory(page);
    await expect(kpi).toHaveText("108 hộp", { timeout: 30000 });

    await logout(page);
  });

  test("Bước E — UC-14/UC-16: Shipper giao & thu tiền mặt, đơn Hoàn tất/Đã thu tiền, cộng 1 tem", async ({
    page,
  }) => {
    test.setTimeout(180000);

    expect(orderCode).not.toBe("");

    await login(page, SHIPPER_USERNAME);
    await page.waitForURL((url) => url.pathname === "/giao-hang", { timeout: 30000 });
    await expect(page.getByRole("heading", { name: "Đơn giao & Thu tiền" })).toBeVisible({
      timeout: 30000,
    });

    const card = page.getByTestId(`delivery-card-${orderCode}`);
    await expect(card).toBeVisible({ timeout: 30000 });
    await expect(card.getByText("Sẵn sàng giao").first()).toBeVisible();
    await expect(
      card.getByRole("button", { name: "Xác nhận thu tiền & Hoàn tất" }),
    ).toHaveCount(0);

    // READY_FOR_DELIVERY → DELIVERING (lúc này mới mở nút thu tiền).
    await card.getByRole("button", { name: "Bắt đầu giao" }).click();
    await expect(card.getByText("Đang giao").first()).toBeVisible({ timeout: 30000 });
    await expect(
      card.getByRole("button", { name: "Xác nhận thu tiền & Hoàn tất" }),
    ).toBeEnabled({ timeout: 30000 });

    await card.getByRole("button", { name: "Xác nhận thu tiền & Hoàn tất" }).click();

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible({ timeout: 30000 });
    await expect(dialog.getByText("Cần thu:", { exact: false })).toBeVisible();

    // Tiền mặt, giữ đúng số tiền hệ thống đề xuất (số thực thu mặc định = tổng phải thu).
    await dialog.getByRole("radio", { name: "Tiền mặt" }).check();
    await dialog.getByRole("button", { name: "Xác nhận thu tiền & Hoàn tất" }).click();
    await expect(dialog).toHaveCount(0, { timeout: 30000 });

    await expect(
      appAlerts(page).filter({ hasText: `Đã xác nhận thu tiền & Hoàn tất đơn #${orderCode}` }),
    ).toBeVisible({ timeout: 30000 });

    // Thẻ rời tab đang giao; tab "Đã hoàn tất hôm nay" hiện Hoàn tất + Đã thu tiền.
    await expect(page.getByTestId(`delivery-card-${orderCode}`)).toHaveCount(0, {
      timeout: 30000,
    });
    await page.getByRole("tab", { name: "Đã hoàn tất hôm nay" }).click();
    const completedCard = page.getByTestId(`delivery-card-${orderCode}`);
    await expect(completedCard).toBeVisible({ timeout: 30000 });
    await expect(completedCard.getByText("Hoàn tất").first()).toBeVisible();
    await expect(completedCard.getByText("Đã thu tiền").first()).toBeVisible();

    // Đối chiếu API: đơn hoàn tất, đã thu đúng tổng phải thu, cộng đúng 1 tem.
    const detail = await apiFetch(page, `/orders/${orderId}`);
    expect(detail.status).toBe(200);
    expect(detail.body.status).toBe("COMPLETED");
    expect(detail.body.payment_status).toBe("PAID");
    expect(detail.body.payment.amount_paid_vnd).toBe(detail.body.total_payable_vnd);
    expect(detail.body.payment.payment_method).toBe("CASH");
    expect(
      detail.body.loyalty_ledgers.map((l) => [l.event_type, l.delta_stamps]),
    ).toEqual([["EARN", 1]]);

    await logout(page);
  });

  test("Bước F — UC-32: P&L tăng khớp chính xác doanh thu/giá vốn/lãi ròng và xuất được CSV + PDF", async ({
    page,
  }) => {
    test.setTimeout(180000);

    expect(baselinePnl).not.toBeNull();
    expect(orderId).not.toBe("");

    await login(page, ACCOUNTANT_USERNAME);
    await page.goto(`${baseUrl}/bao-cao`);
    await expect(
      page.getByRole("heading", { name: "Báo cáo Lãi lỗ theo chi nhánh" }),
    ).toBeVisible({ timeout: 30000 });

    const afterPnl = await fetchPnl(page);

    // --- 1. Đối chiếu số liệu bằng API (nguồn sự thật) ---
    // Doanh thu thực thu tăng đúng số tiền vừa thu của đơn liên hoàn.
    const revenueDelta =
      afterPnl.branches.SG.actual_revenue_vnd - baselinePnl.branches.SG.actual_revenue_vnd;
    const orderRevenue = afterPnl.branches.SG.actual_revenue_vnd > 0 ? revenueDelta : 0;
    expect(revenueDelta).toBe(45000);
    expect(orderRevenue).toBe(45000);

    // Giá vốn tăng đúng bằng giá vốn FEFO của 5 hũ vừa xuất
    // (đọc `unit_actual_cost_vnd` theo mã lô từ `GET /api/inventory/batches` ở Bước B).
    const cogsDelta = afterPnl.branches.SG.cogs_vnd - baselinePnl.branches.SG.cogs_vnd;
    const detail = await apiFetch(page, `/orders/${orderId}`);
    expect(detail.status).toBe(200);
    const outboundAllocations = detail.body.allocations.filter(
      (a) => a.allocation_type === "OUTBOUND",
    );
    expect(outboundAllocations.length).toBeGreaterThan(0);

    let expectedCogs = 0;
    for (const allocation of outboundAllocations) {
      const unitCost = unitCostByBatchCode.get(allocation.batch_code);
      expect(
        unitCost,
        `Thiếu giá vốn/hộp của lô ${allocation.batch_code} trong bảng tồn kho`,
      ).toBeTruthy();
      expectedCogs += Number(allocation.quantity) * Number(unitCost);
    }
    expect(expectedCogs).toBe(19845); // 5 hũ × 3.969 đ/hộp (lô sắp hết hạn SG-20261210-01)
    expect(cogsDelta).toBe(expectedCogs);

    // Lãi ròng tăng đúng chênh lệch doanh thu − giá vốn.
    const netDelta =
      afterPnl.branches.SG.net_profit_vnd - baselinePnl.branches.SG.net_profit_vnd;
    expect(netDelta).toBe(revenueDelta - cogsDelta);

    // Khối Tổng hợp cũng khớp tuyệt đối (Bảo Lộc chưa khai trương = 0).
    expect(
      afterPnl.total.actual_revenue_vnd - baselinePnl.total.actual_revenue_vnd,
    ).toBe(revenueDelta);
    expect(afterPnl.total.cogs_vnd - baselinePnl.total.cogs_vnd).toBe(cogsDelta);
    expect(afterPnl.total.net_profit_vnd - baselinePnl.total.net_profit_vnd).toBe(netDelta);
    expect(afterPnl.branches.BL.actual_revenue_vnd).toBe(0);
    expect(afterPnl.branches.BL.cogs_vnd).toBe(0);

    // --- 2. Đối chiếu trên giao diện SCR-09 ---
    const sgCard = page.getByTestId("pnl-card-SG");
    await expect(sgCard).toBeVisible({ timeout: 30000 });
    const sgRevenueRow = sgCard
      .locator("dl > div")
      .filter({ hasText: "Doanh thu thực thu" });
    await expect(sgRevenueRow).toContainText(vnd(afterPnl.branches.SG.actual_revenue_vnd));
    const sgCogsRow = sgCard.locator("dl > div").filter({ hasText: "Giá vốn (+tặng)" });
    await expect(sgCogsRow).toContainText(vnd(afterPnl.branches.SG.cogs_vnd));
    await expect(sgCard).toContainText(vnd(afterPnl.branches.SG.net_profit_vnd));

    const totalCard = page.getByTestId("pnl-card-TOTAL");
    await expect(totalCard).toBeVisible();
    await expect(
      totalCard.locator("dl > div").filter({ hasText: "Doanh thu thực thu" }),
    ).toContainText(vnd(afterPnl.total.actual_revenue_vnd));
    await expect(totalCard).toContainText(vnd(afterPnl.total.net_profit_vnd));

    // Bảng bóc tách vẫn có dòng Lợi nhuận ròng.
    await expect(page.getByRole("row", { name: /Lợi nhuận ròng/ })).toBeVisible();

    // --- 3. Xuất tệp: CSV & PDF đều tải về được ---
    const csvDownloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Xuất CSV" }).click();
    const csvDownload = await csvDownloadPromise;
    expect(csvDownload.suggestedFilename()).toMatch(/\.csv$/);

    const pdfDownloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Xuất PDF" }).click();
    const pdfDownload = await pdfDownloadPromise;
    expect(pdfDownload.suggestedFilename()).toMatch(/\.pdf$/);
  });
});