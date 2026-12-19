import { expect, test } from "@playwright/test";

import { startE2eEnvironment } from "./e2e-harness.js";

const BRANCH_OPS_USERNAME = "bep.sg@nhungcogai.local";
const SHIPPER_USERNAME = "shipper.sg@nhungcogai.local";
const ACCOUNTANT_USERNAME = "ketoan@nhungcogai.local";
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

const appAlerts = (page) =>
  page.locator('[role="alert"]').filter({ hasNot: page.locator("#__next-route-announcer__") });

/** Gọi thẳng API bằng cookie của phiên trình duyệt (dùng để kiểm chứng dữ liệu sau thao tác UI). */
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

/** Tìm id đơn theo `order_code` qua API danh sách đơn (ADMIN/BRANCH_OPS xem được). */
async function findOrderIdByCode(page, orderCode) {
  const res = await apiFetch(page, `/orders?q=${encodeURIComponent(orderCode)}&limit=50`);
  expect(res.status).toBe(200);
  const found = res.body.data.find((row) => row.order_code === orderCode);
  expect(found, `Không tìm thấy đơn ${orderCode}`).toBeTruthy();
  return found.id;
}

/** Tra động sản phẩm đủ điều kiện tích điểm + Combo 5 hũ (không hardcode id theo seed). */
async function findLoyaltyCombo5Option(page) {
  const res = await apiFetch(page, "/products/options");
  expect(res.status).toBe(200);
  const product = res.body.data.find(
    (p) =>
      p.is_loyalty_eligible === true &&
      (p.combos ?? []).some((c) => Number(c.paid_quantity) === 5),
  );
  expect(product, "Không tìm thấy sản phẩm đủ điều kiện tích điểm có Combo 5").toBeTruthy();
  const combo = product.combos.find((c) => Number(c.paid_quantity) === 5);
  return { productId: Number(product.id), comboId: Number(combo.id) };
}

test.describe("Checklist UC-16 · Luồng Thu tiền đơn hàng & Thẻ tích điểm (E2E)", () => {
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

  test("Luồng 1: Shipper SG thu 65.000 đ đơn ORD-SG-20261218-004 (Chị Hương 2/5→3/5)", async ({
    page,
  }) => {
    test.setTimeout(180000);

    await login(page, SHIPPER_USERNAME);
    await page.waitForURL((url) => url.pathname === "/giao-hang", { timeout: 30000 });

    const card = page.getByTestId("delivery-card-ORD-SG-20261218-004");
    await expect(card).toBeVisible({ timeout: 30000 });
    await expect(card.getByText("Đang giao").first()).toBeVisible();

    // SHIPPER không gọi được GET /api/orders (403) nên lấy id đơn từ link "Xem chi tiết" trên thẻ.
    const detailHref = await card.getByRole("link", { name: "Xem chi tiết" }).getAttribute("href");
    const orderId = String(detailHref).split("/").pop();
    expect(orderId).toMatch(/^\d+$/);

    await card.getByRole("button", { name: "Xác nhận thu tiền & Hoàn tất" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText("Cần thu:", { exact: false })).toBeVisible();

    // E2: chưa chọn hình thức thanh toán → chặn submit và báo lỗi tại chỗ.
    await dialog.getByRole("button", { name: "Xác nhận thu tiền & Hoàn tất" }).click();
    await expect(
      dialog.getByText("Vui lòng chọn hình thức thanh toán (Tiền mặt hoặc Chuyển khoản)."),
    ).toBeVisible();

    // E1: số tiền âm → chặn submit.
    await dialog.getByRole("radio", { name: "Chuyển khoản" }).check();
    await dialog.locator("#collect-payment-amount").fill("-1");
    await dialog.getByRole("button", { name: "Xác nhận thu tiền & Hoàn tất" }).click();
    await expect(
      dialog.getByText("Số tiền thực thu phải là số nguyên từ 0 VND trở lên."),
    ).toBeVisible();

    // Thu đúng số dự kiến.
    await dialog.locator("#collect-payment-amount").fill("65000");
    await dialog.getByRole("button", { name: "Xác nhận thu tiền & Hoàn tất" }).click();
    await expect(dialog).toHaveCount(0, { timeout: 30000 });
    await expect(
      appAlerts(page).filter({ hasText: "Đã xác nhận thu tiền & Hoàn tất đơn #ORD-SG-20261218-004" }),
    ).toBeVisible({ timeout: 30000 });

    // Đơn rời tab đang giao; sang tab "Đã hoàn tất hôm nay" phải thấy Hoàn tất + Đã thu tiền.
    await expect(page.getByTestId("delivery-card-ORD-SG-20261218-004")).toHaveCount(0, {
      timeout: 30000,
    });
    await page.getByRole("tab", { name: "Đã hoàn tất hôm nay" }).click();
    const completedCard = page.getByTestId("delivery-card-ORD-SG-20261218-004");
    await expect(completedCard).toBeVisible({ timeout: 30000 });
    await expect(completedCard.getByText("Hoàn tất").first()).toBeVisible();
    await expect(completedCard.getByText("Đã thu tiền").first()).toBeVisible();

    const detail = await apiFetch(page, `/orders/${orderId}`);
    expect(detail.status).toBe(200);
    expect(detail.body.status).toBe("COMPLETED");
    expect(detail.body.payment_status).toBe("PAID");
    expect(detail.body.payment).toMatchObject({
      payment_method: "BANK_TRANSFER",
      amount_paid_vnd: 65000,
    });
    expect(
      detail.body.loyalty_ledgers.map((l) => [l.event_type, l.delta_stamps]),
    ).toEqual([["EARN", 1]]);
  });

  test("Luồng 2: BRANCH_OPS SG thu tại quầy đơn SELF_PICKUP ở READY_FOR_DELIVERY (SCR-07)", async ({
    page,
  }) => {
    test.setTimeout(180000);

    // ADMIN tạo đơn SELF_PICKUP cho Chị Lan rồi BRANCH_OPS soạn & xuất FEFO để đơn sẵn sàng giao.
    await login(page, "admin@nhungcogai.local");
    const { productId, comboId } = await findLoyaltyCombo5Option(page);
    const created = await apiFetch(page, "/orders", {
      method: "POST",
      body: JSON.stringify({
        branch_id: 1,
        customer_phone: "0901234567",
        customer_name: "Chị Lan",
        delivery_method: "SELF_PICKUP",
        delivery_scheduled_at: new Date(Date.now() + 2 * 3600000).toISOString(),
        items: [{ product_id: productId, product_combo_id: comboId, paid_quantity: 1 }],
      }),
    });
    expect(created.status).toBe(201);
    const orderId = created.body.id;
    await logout(page);

    await login(page, BRANCH_OPS_USERNAME);

    let detail = await apiFetch(page, `/orders/${orderId}`);
    expect(detail.status).toBe(200);
    if (detail.body.status === "WAITING_PREP") {
      const claimed = await apiFetch(page, `/orders/${orderId}/claim-prep`, { method: "POST" });
      expect(claimed.status).toBe(200);
      detail = await apiFetch(page, `/orders/${orderId}`);
    }
    if (detail.body.status === "PREPARING") {
      const allocated = await apiFetch(page, `/orders/${orderId}/allocate-fefo`, {
        method: "POST",
        body: JSON.stringify({ delivery_method: "SELF_PICKUP" }),
      });
      expect(allocated.status).toBe(200);
      detail = await apiFetch(page, `/orders/${orderId}`);
    }
    expect(detail.body.status).toBe("READY_FOR_DELIVERY");
    expect(detail.body.delivery_method).toBe("SELF_PICKUP");

    await page.goto(`${baseUrl}/don-hang/${orderId}`);
    await expect(page.getByRole("button", { name: "Thu tiền tại quầy & Hoàn tất" })).toBeVisible({
      timeout: 30000,
    });
    await page.getByRole("button", { name: "Thu tiền tại quầy & Hoàn tất" }).click();

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await dialog.getByRole("radio", { name: "Tiền mặt" }).check();
    await dialog.getByRole("button", { name: "Xác nhận thu tiền & Hoàn tất" }).click();
    await expect(dialog).toHaveCount(0, { timeout: 30000 });

    await expect(
      appAlerts(page).filter({ hasText: `Đã xác nhận thu tiền & Hoàn tất đơn hàng.` }),
    ).toBeVisible({ timeout: 30000 });
    await expect(page.getByText("Hoàn tất").first()).toBeVisible({ timeout: 30000 });
    await expect(page.getByText("Đã thu tiền").first()).toBeVisible({ timeout: 30000 });
    await expect(
      page.getByRole("button", { name: "Thu tiền tại quầy & Hoàn tất" }),
    ).toHaveCount(0);
  });

  test("Luồng 3: đơn thứ 5 của Chị Thảo 4/5 → thông báo 'Đã tặng 2 hũ · thẻ về 0/5'", async ({
    page,
  }) => {
    test.setTimeout(180000);

    // ADMIN tạo đơn Combo 5 cho Chị Thảo (4/5) → tự gắn loyalty_bonus_quantity = 2.
    await login(page, "admin@nhungcogai.local");
    const { productId, comboId } = await findLoyaltyCombo5Option(page);
    const created = await apiFetch(page, "/orders", {
      method: "POST",
      body: JSON.stringify({
        branch_id: 1,
        customer_phone: "0903111222",
        customer_name: "Chị Thảo",
        delivery_method: "SELF_PICKUP",
        delivery_scheduled_at: new Date(Date.now() + 3 * 3600000).toISOString(),
        items: [{ product_id: productId, product_combo_id: comboId, paid_quantity: 1 }],
      }),
    });
    expect(created.status).toBe(201);
    const orderId = created.body.id;
    expect(created.body.loyalty).toMatchObject({ redeemed: true });
    await logout(page);

    await login(page, BRANCH_OPS_USERNAME);
    const claimed = await apiFetch(page, `/orders/${orderId}/claim-prep`, { method: "POST" });
    expect(claimed.status).toBe(200);
    const allocated = await apiFetch(page, `/orders/${orderId}/allocate-fefo`, {
      method: "POST",
      body: JSON.stringify({ delivery_method: "SELF_PICKUP" }),
    });
    expect(allocated.status).toBe(200);

    await page.goto(`${baseUrl}/don-hang/${orderId}`);
    await page.getByRole("button", { name: "Thu tiền tại quầy & Hoàn tất" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await dialog.getByRole("radio", { name: "Tiền mặt" }).check();
    await dialog.getByRole("button", { name: "Xác nhận thu tiền & Hoàn tất" }).click();
    await expect(dialog).toHaveCount(0, { timeout: 30000 });

    await expect(
      appAlerts(page).filter({ hasText: "Đã tặng 2 hũ · thẻ về 0/5." }),
    ).toBeVisible({ timeout: 30000 });

    const detail = await apiFetch(page, `/orders/${orderId}`);
    expect(detail.status).toBe(200);
    expect(
      detail.body.loyalty_ledgers.map((l) => [l.event_type, l.delta_stamps]),
    ).toEqual([
      ["EARN", 1],
      ["REDEEM", -5],
    ]);
  });

  test("Ca tiêu cực: ACCOUNTANT không thấy nút thu tiền; API chặn 403 AUTH-002 / 409 BIZ-008 / 422 VAL-003", async ({
    page,
  }) => {
    test.setTimeout(180000);

    await login(page, ACCOUNTANT_USERNAME);
    await page.goto(`${baseUrl}/giao-hang`);
    await expect(page.getByRole("heading", { name: "Đơn giao & Thu tiền" })).toBeVisible({
      timeout: 30000,
    });
    await expect(
      page.getByRole("button", { name: "Xác nhận thu tiền & Hoàn tất" }),
    ).toHaveCount(0);

    const paidOrderId = await findOrderIdByCode(page, "ORD-SG-20261218-006");
    const forbidden = await apiFetch(page, `/orders/${paidOrderId}/payments`, {
      method: "POST",
      body: JSON.stringify({ payment_method: "CASH", amount_paid_vnd: 69000 }),
    });
    expect(forbidden.status).toBe(403);
    expect(forbidden.body.code).toBe("AUTH-002");
    await logout(page);

    // Đơn đã PAID + sai số tiền kiểm qua quyền ADMIN.
    await login(page, "admin@nhungcogai.local");
    const alreadyPaid = await apiFetch(page, `/orders/${paidOrderId}/payments`, {
      method: "POST",
      body: JSON.stringify({ payment_method: "CASH", amount_paid_vnd: 69000 }),
    });
    expect(alreadyPaid.status).toBe(409);
    expect(alreadyPaid.body.code).toBe("BIZ-008");

    const negative = await apiFetch(page, `/orders/${paidOrderId}/payments`, {
      method: "POST",
      body: JSON.stringify({ payment_method: "CASH", amount_paid_vnd: -1 }),
    });
    expect(negative.status).toBe(422);
    expect(negative.body.code).toBe("VAL-003");

    // Đối chiếu Thẻ tích điểm sau các luồng trước: Chị Thảo về 0/5 (TC-69d), Chị Hương 2/5 → 3/5.
    const thaoCustomer = await apiFetch(page, "/customers?q=0903111222");
    expect(thaoCustomer.status).toBe(200);
    expect(
      thaoCustomer.body.data.find((c) => c.phone === "0903111222")?.loyalty_stamp_count,
    ).toBe(0);

    const huongCustomer = await apiFetch(page, "/customers?q=0909444555");
    expect(huongCustomer.status).toBe(200);
    expect(
      huongCustomer.body.data.find((c) => c.phone === "0909444555")?.loyalty_stamp_count,
    ).toBe(3);
  });
});