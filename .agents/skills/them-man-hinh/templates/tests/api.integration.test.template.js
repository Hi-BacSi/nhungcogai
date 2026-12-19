/**
 * Template Integration Test (API) — Đặt tại `tests/integration/<domain>.test.js`
 * Dùng Vitest + Supertest, bắt buộc có sẵn ca `401 AUTH-001`, `403 AUTH-002`, `422 VAL-003`.
 */

import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../../src/api/app.js";

describe("<Domain> API Integration", () => {
  const app = createApp();

  it("trả 401 AUTH-001 khi chưa đăng nhập", async () => {
    const res = await request(app).get("/api/<domain>");
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("AUTH-001");
  });

  it.todo("trả 403 AUTH-002 khi vai trò không có quyền hoặc sai chi nhánh");
  it.todo("trả 422 VAL-003 khi dữ liệu vi phạm luật nghiệp vụ");
});
