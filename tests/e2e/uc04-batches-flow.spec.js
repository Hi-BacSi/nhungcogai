import { expect, test } from "@playwright/test";

import { startE2eEnvironment } from "./e2e-harness.js";

const BRANCH_OPS_USERNAME = "bep.sg@nhungcogai.local";
const ACCOUNTANT_USERNAME = "ketoan@nhungcogai.local";
const VALID_PASSWORD = process.env.SEED_DEFAULT_PASSWORD || "MatKhauDev@123";

let envHandle = null;
let baseUrl = "";

/** Đăng nhập bằng form `/login` (chờ điều hướng xong) rồi mở `/me-nau`. */
async function loginAndOpenBatches(page, username) {
  await page.goto(`${baseUrl}/login`);
  await page.locator("#login-username").fill(username);
  await page.locator("#login-password").fill(VALID_PASSWORD);
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  // Chờ đăng nhập xong hẳn (rời /login) trước khi điều hướng tiếp,
  // tránh cắt ngang request tạo phiên. Mỗi chức vụ có trang mặc định khác nhau.
  await page.waitForURL((url) => !url.pathname.startsWith("/login"), {
    timeout: 30000,
  });

  await page.goto(`${baseUrl}/me-nau`);
  await expect(
    page.getByRole("heading", { name: "Ghi nhận Mẻ nấu & Nhập lô" }),
  ).toBeVisible();
}

/** Ngày hôm nay `YYYY-MM-DD` theo giờ Việt Nam (UTC+7). */
function todayVnYmd() {
  return new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
}

test.describe("Checklist UC-04 · Màn hình Mẻ nấu & Nhập lô (E2E)", () => {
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

  test("BRANCH_OPS Sài Gòn tạo mẻ 64 hộp/250.000đ, thấy 3.906 đ/hộp và dữ liệu còn sau khi tải lại", async ({
    page,
  }) => {
    test.setTimeout(120000);

    await loginAndOpenBatches(page, BRANCH_OPS_USERNAME);

    // Chi nhánh bị khóa cứng theo phiên của Bếp Sài Gòn.
    const branchField = page.locator("#batch-branch-id");
    await expect(branchField).toHaveValue(/Sài Gòn \(khóa theo chi nhánh\)/);
    await expect(branchField).toBeDisabled();

    await page.locator("#batch-initial-quantity").fill("64");
    await page.locator("#batch-ingredient-cost").fill("250000");

    // Dòng dự kiến tính đúng 250.000 ÷ 64 = 3.906 đ/hộp.
    const preview = page.locator("#batch-preview");
    await expect(preview).toContainText("Giá vốn thực tế:");
    await expect(preview).toContainText("3.906 đ");

    await page.getByRole("button", { name: "Lưu mẻ nấu & Nhập tủ" }).click();

    const successAlert = page.locator('[role="alert"]').filter({ hasText: "Đã tạo lô" });
    await expect(successAlert).toBeVisible();
    const alertText = await successAlert.innerText();
    const codeMatch = alertText.match(/SG-\d{8}-\d{2}/);
    expect(codeMatch).not.toBeNull();
    const batchCode = codeMatch[0];
    expect(alertText).toContain("3.906 đ/hộp");

    const newRow = page.locator("tbody tr", { hasText: batchCode });
    await expect(newRow).toBeVisible();
    await expect(newRow).toContainText("3.906 đ");
    await expect(newRow).toContainText("Quỹ chi nhánh");

    // Tải lại trang: dòng vừa tạo vẫn còn (đọc từ PostgreSQL thật).
    await page.reload();
    await expect(
      page.getByRole("heading", { name: "Ghi nhận Mẻ nấu & Nhập lô" }),
    ).toBeVisible();
    await expect(page.locator("tbody tr", { hasText: batchCode })).toBeVisible();

    // Đối chiếu trực tiếp API: đúng 1 lô mang mã vừa tạo, giá vốn 3.906.
    const apiRes = await page.request.get(
      `${baseUrl}/api/batches?q=${batchCode}&limit=10`,
    );
    expect(apiRes.status()).toBe(200);
    const apiBody = await apiRes.json();
    const found = apiBody.data.filter((row) => row.batch_code === batchCode);
    expect(found).toHaveLength(1);
    expect(found[0].unit_actual_cost_vnd).toBe(3906);
    expect(found[0].initial_quantity).toBe(64);
  });

  test("Cảnh báo E5: chi phí 600.000đ/64 hộp lệch định mức phải xác nhận mới lưu", async ({ page }) => {
    test.setTimeout(120000);

    await loginAndOpenBatches(page, BRANCH_OPS_USERNAME);

    await page.locator("#batch-initial-quantity").fill("64");
    await page.locator("#batch-ingredient-cost").fill("600000");
    await expect(page.locator("#batch-preview")).toContainText("9.375 đ");

    await page.getByRole("button", { name: "Lưu mẻ nấu & Nhập tủ" }).click();

    const dialog = page.locator('[role="dialog"]');
    await expect(dialog).toBeVisible();
    await expect(
      dialog.getByRole("heading", { name: "Cảnh báo chi phí nguyên liệu bất thường" }),
    ).toBeVisible();
    await expect(dialog).toContainText("9.375 đ/hộp");

    // Đóng lại: không ghi mẻ nào.
    await dialog.getByRole("button", { name: "Đóng lại" }).click();
    await expect(dialog).toBeHidden();
    await expect(page.locator('[role="alert"]').filter({ hasText: "Đã tạo lô" })).toHaveCount(0);

    // Xác nhận: lưu thành công.
    await page.getByRole("button", { name: "Lưu mẻ nấu & Nhập tủ" }).click();
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Vẫn lưu mẻ nấu" }).click();
    await expect(dialog).toBeHidden();
    await expect(
      page.locator('[role="alert"]').filter({ hasText: "Đã tạo lô" }),
    ).toBeVisible();
  });

  test("ACCOUNTANT chỉ xem lịch sử, không có form tạo mẻ và bị 403 AUTH-002 khi gọi POST", async ({
    page,
  }) => {
    test.setTimeout(120000);

    await loginAndOpenBatches(page, ACCOUNTANT_USERNAME);

    await expect(
      page.getByText("Tài khoản Kế toán đang xem lịch sử mẻ nấu ở chế độ chỉ đọc."),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Lưu mẻ nấu & Nhập tủ" })).toHaveCount(0);
    await expect(page.locator("#batch-initial-quantity")).toHaveCount(0);

    const res = await page.request.post(`${baseUrl}/api/batches`, {
      data: {
        branch_id: 1,
        product_id: 1,
        cooked_date: todayVnYmd(),
        initial_quantity: 64,
        ingredient_cost_vnd: 250000,
        funding_source: "BRANCH_FUND",
      },
    });
    expect(res.status()).toBe(403);
    expect((await res.json()).code).toBe("AUTH-002");
  });

  test("Tiêu cực trên PostgreSQL thật: bỏ trống trường, số hộp 0, gửi đúp và chéo chi nhánh", async ({
    page,
  }) => {
    test.setTimeout(180000);

    await loginAndOpenBatches(page, BRANCH_OPS_USERNAME);

    // 1) Bỏ trống số hộp và chi phí → chặn tại giao diện với VAL-001.
    await page.getByRole("button", { name: "Lưu mẻ nấu & Nhập tủ" }).click();
    await expect(
      page.locator('[role="alert"]').filter({ hasText: "VAL-001" }).first(),
    ).toBeVisible();

    // 2) Số hộp = 0 → backend trả 422 VAL-003 và hiển thị nguyên câu chuẩn.
    await page.locator("#batch-initial-quantity").fill("0");
    await page.locator("#batch-ingredient-cost").fill("250000");
    await page.getByRole("button", { name: "Lưu mẻ nấu & Nhập tủ" }).click();
    await expect(
      page
        .locator('div[role="alert"].ncg-error')
        .filter({ hasText: "[VAL-003] Giá trị số lượng hoặc số tiền phải lớn hơn 0." }),
    ).toBeVisible();
    await expect(page.locator("#batch-initial-quantity-error")).toHaveText(
      "Giá trị số lượng hoặc số tiền phải lớn hơn 0.",
    );

    // 3) Gửi đúp 2 POST liên tiếp → 2 mã lô khác nhau, không va unique.
    const payload = {
      product_id: 1,
      cooked_date: todayVnYmd(),
      initial_quantity: 63,
      ingredient_cost_vnd: 250000,
      funding_source: "BRANCH_FUND",
      purchase_note: "Kiểm thử tiêu cực gửi đúp E2E",
    };
    const first = await page.request.post(`${baseUrl}/api/batches`, { data: payload });
    expect(first.status()).toBe(201);
    const second = await page.request.post(`${baseUrl}/api/batches`, { data: payload });
    expect(second.status()).toBe(201);

    const firstCode = (await first.json()).batch_code;
    const secondCode = (await second.json()).batch_code;
    expect(firstCode).not.toBe(secondCode);
    expect(firstCode).toMatch(/^SG-\d{8}-\d{2}$/);

    // 4) Bếp Sài Gòn gửi chi nhánh Bảo Lộc → 403 AUTH-002.
    const crossBranch = await page.request.post(`${baseUrl}/api/batches`, {
      data: { ...payload, branch_id: 2 },
    });
    expect(crossBranch.status()).toBe(403);
    expect((await crossBranch.json()).code).toBe("AUTH-002");
  });
});