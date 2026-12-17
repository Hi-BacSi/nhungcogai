import { defineConfig } from "vitest/config";

// Bộ kiểm thử nhanh: Unit (thuần, không I/O) + Integration/API (Supertest).
// Chạy sau mỗi lần sửa mã: `npm test`
export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/unit/**/*.test.js", "tests/integration/**/*.test.js"],
    reporters: ["default"],
    clearMocks: true,
  },
});
