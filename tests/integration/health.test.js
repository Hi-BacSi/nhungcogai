import { describe, it, expect } from "vitest";
import request from "supertest";

import { createApp } from "../../src/api/app.js";

/**
 * Integration test cho khung API (Route → Service → Repository).
 *
 * Chạy được trên máy CHƯA BẬT PostgreSQL: repository được tiêm giả (DI) nên
 * không mở kết nối CSDL thật. Không đọc/ghi `.env`.
 */

/** Repository giả: giả lập DB sống. */
const healthyRepository = {
  ping: async () => ({ ok: true }),
};

/** Repository giả: giả lập DB sập (ném lỗi như `pg` mất kết nối). */
const brokenRepository = {
  ping: async () => {
    throw new Error("connect ECONNREFUSED 127.0.0.1:5432");
  },
};

describe("GET /api/health — kiểm tra sống", () => {
  it("trả 200 và có header X-Trace-Id (không kiểm DB)", async () => {
    const app = createApp({ healthRepository: healthyRepository });

    const res = await request(app).get("/api/health");

    expect(res.status).toBe(200);
    expect(res.headers["x-trace-id"]).toBeTruthy();
    expect(res.body).toMatchObject({ status: "ok", database: "up" });
    expect(typeof res.body.checked_at).toBe("string");
    expect(new Date(res.body.checked_at).toString()).not.toBe("Invalid Date");
  });

  it("giữ nguyên X-Trace-Id do client gửi lên", async () => {
    const app = createApp({ healthRepository: healthyRepository });

    const res = await request(app)
      .get("/api/health")
      .set("X-Trace-Id", "trace-thu-nghiem-001");

    expect(res.status).toBe(200);
    expect(res.headers["x-trace-id"]).toBe("trace-thu-nghiem-001");
  });

  it("DB sập nhưng không yêu cầu check_db -> vẫn 200, database='down'", async () => {
    const app = createApp({ healthRepository: brokenRepository });

    const res = await request(app).get("/api/health");

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: "ok", database: "down" });
  });

  it("check_db=true khi DB sập -> 500 DB-001 đúng khuôn lỗi", async () => {
    const app = createApp({ healthRepository: brokenRepository });

    const res = await request(app).get("/api/health?check_db=true");

    expect(res.status).toBe(500);
    expect(res.headers["x-trace-id"]).toBeTruthy();
    expect(res.body).toEqual({
      code: "DB-001",
      message: "Hệ thống đang bận, vui lòng thử lại sau vài giây.",
      details: [],
    });
    expect(res.body).not.toHaveProperty("error");
    expect(JSON.stringify(res.body)).not.toMatch(/ECONNREFUSED|5432/);
  });

  it("check_db=true khi DB sống -> 200", async () => {
    const app = createApp({ healthRepository: healthyRepository });

    const res = await request(app).get("/api/health?check_db=true");

    expect(res.status).toBe(200);
    expect(res.body.database).toBe("up");
  });

  it("check_db sai định dạng -> 400 VAL-001 kèm details[].field", async () => {
    const app = createApp({ healthRepository: healthyRepository });

    const res = await request(app).get("/api/health?check_db=sai");

    expect(res.status).toBe(400);
    expect(res.body.code).toBe("VAL-001");
    expect(res.body.message).toBe(
      "Dữ liệu chưa hợp lệ, vui lòng kiểm tra lại các trường được đánh dấu.",
    );
    expect(res.body.details).toEqual(
      expect.arrayContaining([expect.objectContaining({ field: "check_db" })]),
    );
  });
});

describe("Chuẩn hóa lỗi chung", () => {
  it("route không tồn tại -> 404 APP-002 đúng khuôn phẳng", async () => {
    const app = createApp({ healthRepository: healthyRepository });

    const res = await request(app).get("/api/khong-ton-tai");

    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      code: "APP-002",
      message:
        "Không tìm thấy dữ liệu yêu cầu, vui lòng tải lại trang hoặc kiểm tra lại đường dẫn.",
      details: [],
    });
    expect(res.headers["x-trace-id"]).toBeTruthy();
  });
});

describe("Tài liệu API tự sinh", () => {
  it("GET /docs.json trả OpenAPI 3.0 có /api/health", async () => {
    const app = createApp({ healthRepository: healthyRepository });

    const res = await request(app).get("/docs.json");

    expect(res.status).toBe(200);
    expect(res.body.openapi).toMatch(/^3\./);
    expect(res.body.info.title).toContain("Những Cô Gái");
    expect(res.body.paths["/api/health"].get).toBeTruthy();
    expect(res.body.components.schemas.ErrorResponse).toBeTruthy();
  });

  it("GET /docs trả trang tài liệu tương tác (Swagger UI)", async () => {
    const app = createApp({ healthRepository: healthyRepository });

    const res = await request(app).get("/docs/");

    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toMatch(/text\/html/);
  });
});
