/**
 * Template E2E Playwright — Đặt tại `tests/e2e/<domain>.spec.js`
 * Dùng `e2e-harness.js` để dựng PostgreSQL + API + Web sạch cho luồng sống còn.
 */

import { test, expect } from "@playwright/test";

test.describe("<Domain> E2E", () => {
  test("luồng chính: đăng nhập và thao tác thành công", async ({ page }) => {
    await page.goto("/login");
    await expect(page).toHaveURL(/\/login/);
  });
});
