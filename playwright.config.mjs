import { defineConfig } from "@playwright/test";

// Bộ kiểm thử chậm: E2E qua trình duyệt thật (web + api).
// Chạy trước khi merge / deploy: `npm run test:e2e`
export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: "**/*.spec.js",
  fullyParallel: false,
  // Bộ E2E dùng chung 1 container Docker + cổng cố định nên phải chạy tuần tự giữa các tệp spec.
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"]],
  use: {
    baseURL: process.env.E2E_BASE_URL || "http://localhost:3000",
    trace: "on-first-retry",
  },
});
