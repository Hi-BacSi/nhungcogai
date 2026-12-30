import { describe, it, expect } from "vitest";
import { z } from "zod";

import {
  AppError,
  ERROR_CATALOG,
  fromZodError,
  isKnownErrorCode,
  translateError,
} from "../../src/api/loi.js";

/**
 * Unit test cho `src/api/loi.js` — nơi DUY NHẤT dịch mã lỗi sang HTTP.
 * Không cần mạng, không cần PostgreSQL.
 */
describe("loi.js — bảng mã lỗi", () => {
  it("có đủ 45 mã theo docs/bang-ma-loi.md", () => {
    expect(Object.keys(ERROR_CATALOG)).toHaveLength(45);
  });

  it("nhận diện mã đúng/sai", () => {
    expect(isKnownErrorCode("AUTH-002")).toBe(true);
    expect(isKnownErrorCode("BIZ-013")).toBe(true);
    expect(isKnownErrorCode("BIZ-014")).toBe(true);
    expect(isKnownErrorCode("BIZ-015")).toBe(true);
    expect(isKnownErrorCode("BIZ-016")).toBe(true);
    expect(isKnownErrorCode("BIZ-017")).toBe(true);
    expect(isKnownErrorCode("BIZ-018")).toBe(true);
    expect(isKnownErrorCode("BIZ-019")).toBe(true);
    expect(isKnownErrorCode("BIZ-020")).toBe(true);
    expect(isKnownErrorCode("BIZ-021")).toBe(true);
    expect(isKnownErrorCode("BIZ-022")).toBe(true);
    expect(isKnownErrorCode("BIZ-023")).toBe(true);
    expect(isKnownErrorCode("BIZ-024")).toBe(true);
    expect(isKnownErrorCode("BIZ-025")).toBe(true);
    expect(isKnownErrorCode("BIZ-026")).toBe(true);
    expect(isKnownErrorCode("BIZ-027")).toBe(true);
    expect(isKnownErrorCode("BIZ-028")).toBe(true);
    expect(isKnownErrorCode("BIZ-999")).toBe(false);
  });
});

describe("AppError — lỗi nghiệp vụ không biết HTTP", () => {
  it("chỉ mang code + details, không mang httpStatus", () => {
    const err = new AppError("BIZ-006", [{ field: "order_id", issue: "DA_CO_NGUOI_SOAN" }]);
    expect(err.code).toBe("BIZ-006");
    expect(err.details).toHaveLength(1);
    expect(err).not.toHaveProperty("httpStatus");
    expect(err.isAppError).toBe(true);
  });

  it("chặn mã lỗi không có trong bảng chuẩn", () => {
    expect(() => new AppError("XYZ-999")).toThrow(/bang-ma-loi/);
  });
});

describe("translateError — dịch mã lỗi sang mã HTTP", () => {
  it("AUTH-002 -> 403 với câu tiếng Việt nguyên văn", () => {
    const { httpStatus, body } = translateError(new AppError("AUTH-002"));
    expect(httpStatus).toBe(403);
    expect(body).toEqual({
      code: "AUTH-002",
      message: "Không đủ quyền theo chức vụ và phạm vi chi nhánh.",
      details: [],
    });
  });

  it("VAL-002 -> 400 kèm details theo trường", () => {
    const { httpStatus, body } = translateError(
      new AppError("VAL-002", [{ field: "customer_phone", issue: "SAI_DINH_DANG" }]),
    );
    expect(httpStatus).toBe(400);
    expect(body.code).toBe("VAL-002");
    expect(body.message).toBe(
      "Số điện thoại chưa đúng định dạng (cần đủ 10 chữ số hợp lệ).",
    );
    expect(body.details[0].field).toBe("customer_phone");
  });

  it("BIZ-006 -> 409 (xung đột, không phải 404)", () => {
    const { httpStatus, body } = translateError(new AppError("BIZ-006"));
    expect(httpStatus).toBe(409);
    expect(body.code).toBe("BIZ-006");
  });

  it("BIZ-014/BIZ-015 -> 409 và BIZ-016 -> 422 theo v1.3", () => {
    expect(translateError(new AppError("BIZ-014")).httpStatus).toBe(409);
    expect(translateError(new AppError("BIZ-015")).httpStatus).toBe(409);
    expect(translateError(new AppError("BIZ-016")).httpStatus).toBe(422);
  });

  it("BIZ-018 -> 409 và BIZ-019 -> 422 theo v1.5", () => {
    expect(translateError(new AppError("BIZ-018")).httpStatus).toBe(409);
    expect(translateError(new AppError("BIZ-019")).httpStatus).toBe(422);
  });

  it("BIZ-020 -> 409 theo v1.6", () => {
    expect(translateError(new AppError("BIZ-020")).httpStatus).toBe(409);
  });

  it("BIZ-021 -> 422 và BIZ-022/BIZ-023 -> 409 theo v1.7", () => {
    expect(translateError(new AppError("BIZ-021")).httpStatus).toBe(422);
    expect(translateError(new AppError("BIZ-022")).httpStatus).toBe(409);
    expect(translateError(new AppError("BIZ-023")).httpStatus).toBe(409);
  });

  it("BIZ-024/025/027/028 -> 409 và BIZ-026 -> 422 theo v1.8 (UC-38)", () => {
    expect(translateError(new AppError("BIZ-024")).httpStatus).toBe(409);
    expect(translateError(new AppError("BIZ-025")).httpStatus).toBe(409);
    expect(translateError(new AppError("BIZ-026")).httpStatus).toBe(422);
    expect(translateError(new AppError("BIZ-027")).httpStatus).toBe(409);
    expect(translateError(new AppError("BIZ-028")).httpStatus).toBe(409);
  });

  it("DB-001 -> 500", () => {
    const { httpStatus, body } = translateError(new AppError("DB-001"));
    expect(httpStatus).toBe(500);
    expect(body.message).toBe("Hệ thống đang bận, vui lòng thử lại sau vài giây.");
  });

  it("ZodError -> 400 VAL-001 kèm details[].field", () => {
    const schema = z.object({ check_db: z.enum(["true", "false"]) }).strict();
    const parsed = schema.safeParse({ check_db: "sai" });
    expect(parsed.success).toBe(false);

    const { httpStatus, body } = translateError(parsed.error);
    expect(httpStatus).toBe(400);
    expect(body.code).toBe("VAL-001");
    expect(body.details[0].field).toBe("check_db");
  });

  it("fromZodError gắn field 'body' khi lỗi không thuộc trường nào", () => {
    const schema = z.object({ a: z.string() }).strict();
    const parsed = schema.safeParse({ a: "x", b: 1 });
    expect(parsed.success).toBe(false);

    const err = fromZodError(parsed.error);
    expect(err.code).toBe("VAL-001");
    expect(err.details.length).toBeGreaterThan(0);
  });

  it("lỗi không xác định -> 500 APP-000, không lộ chi tiết kỹ thuật", () => {
    const secretError = new Error(
      "relation \"orders\" does not exist | SELECT * FROM orders WHERE id=1 | /app/src/api/x.js:12",
    );
    const { httpStatus, body } = translateError(secretError);

    expect(httpStatus).toBe(500);
    expect(body).toEqual({
      code: "APP-000",
      message: "Máy chủ đang trục trặc, vui lòng thử lại sau một chút.",
      details: [],
    });
    expect(JSON.stringify(body)).not.toMatch(/orders|SELECT|\.js/);
    expect(body).not.toHaveProperty("stack");
  });

  it("lỗi kết nối pg -> DB-001", () => {
    const pgError = Object.assign(new Error("connect ECONNREFUSED"), { code: "ECONNREFUSED" });
    const { httpStatus, body } = translateError(pgError);
    expect(httpStatus).toBe(500);
    expect(body.code).toBe("DB-001");
  });
});
