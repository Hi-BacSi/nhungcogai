import { describe, it, expect } from "vitest";
import request from "supertest";

import { createApp } from "../../src/api/app.js";

/**
 * Integration test cho route debug bắn lỗi mẫu Sentry.
 *
 * Quy tắc cần bảo vệ:
 *  - production: LUÔN 404 APP-002 (không tồn tại đường dẫn).
 *  - staging: thiếu/sai token -> 403 AUTH-002; đúng token -> 500 APP-000 (không lộ stack).
 */

const healthyRepository = { ping: async () => ({ ok: true }) };

const DEBUG_TOKEN = "token-gia-lap-dung-cho-test";
const TEST_JWT_SECRET = "test-debug-jwt-secret-must-be-at-least-32-chars";

function stagingApp() {
  return createApp({
    healthRepository: healthyRepository,
    appEnv: "staging",
    stagingDebugToken: DEBUG_TOKEN,
    jwtSecret: TEST_JWT_SECRET,
  });
}

function productionApp() {
  return createApp({
    healthRepository: healthyRepository,
    appEnv: "production",
    stagingDebugToken: DEBUG_TOKEN,
    jwtSecret: TEST_JWT_SECRET,
  });
}

describe("POST /api/debug/sentry-test — chặn ở production", () => {
  it("production + token đúng vẫn trả 404 APP-002", async () => {
    const res = await request(productionApp())
      .post("/api/debug/sentry-test")
      .set("X-Debug-Token", DEBUG_TOKEN);

    expect(res.status).toBe(404);
    expect(res.body.code).toBe("APP-002");
  });

  it("development cũng tắt endpoint (404 APP-002)", async () => {
    const app = createApp({
      healthRepository: healthyRepository,
      appEnv: "development",
      stagingDebugToken: DEBUG_TOKEN,
    });

    const res = await request(app).post("/api/debug/sentry-test");

    expect(res.status).toBe(404);
    expect(res.body.code).toBe("APP-002");
  });

  it("staging nhưng STAGING_DEBUG_TOKEN trống -> 404 APP-002", async () => {
    const app = createApp({
      healthRepository: healthyRepository,
      appEnv: "staging",
      stagingDebugToken: "",
      jwtSecret: TEST_JWT_SECRET,
    });

    const res = await request(app).post("/api/debug/sentry-test");

    expect(res.status).toBe(404);
    expect(res.body.code).toBe("APP-002");
  });
});

describe("POST /api/debug/sentry-test — bảo vệ token ở staging", () => {
  it("thiếu header X-Debug-Token -> 403 AUTH-002", async () => {
    const res = await request(stagingApp()).post("/api/debug/sentry-test");

    expect(res.status).toBe(403);
    expect(res.body.code).toBe("AUTH-002");
  });

  it("sai token -> 403 AUTH-002", async () => {
    const res = await request(stagingApp())
      .post("/api/debug/sentry-test")
      .set("X-Debug-Token", "sai-token");

    expect(res.status).toBe(403);
    expect(res.body).toEqual({
      code: "AUTH-002",
      message: "Không đủ quyền theo chức vụ và phạm vi chi nhánh.",
      details: [],
    });
  });

  it("đúng token -> 500 APP-000, có X-Trace-Id, không lộ stack trace", async () => {
    const res = await request(stagingApp())
      .post("/api/debug/sentry-test")
      .set("X-Debug-Token", DEBUG_TOKEN);

    expect(res.status).toBe(500);
    expect(res.headers["x-trace-id"]).toBeTruthy();
    expect(res.body).toEqual({
      code: "APP-000",
      message: "Máy chủ đang trục trặc, vui lòng thử lại sau một chút.",
      details: [],
    });
    expect(JSON.stringify(res.body)).not.toContain("Sentry staging smoke test");
    expect(res.body).not.toHaveProperty("stack");
  });
});

describe("Ghi log có cấu trúc", () => {
  it("không làm đổi hợp đồng /api/health sau khi thêm request logger", async () => {
    const res = await request(stagingApp()).get("/api/health");

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: "ok", database: "up" });
    expect(res.headers["x-trace-id"]).toBeTruthy();
  });
});
