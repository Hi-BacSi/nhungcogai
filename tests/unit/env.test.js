import { describe, it, expect, vi } from "vitest";

import { validateEnv, loadEnvOrExit } from "../../src/api/config/env.js";

/**
 * Unit test cho kiểm tra biến môi trường lúc khởi động (fail-fast).
 * Mọi giá trị ở đây là CHUỖI GIẢ LẬP — không phải bí mật thật.
 */

const JWT_OK = "a".repeat(40);

/** Bộ biến hợp lệ tối thiểu cho môi trường development. */
const baseEnv = {
  APP_ENV: "development",
  NODE_ENV: "development",
  DATABASE_URL: "postgresql://ncg:placeholder@localhost:5432/ncg",
  JWT_SECRET: "placeholder-jwt-secret",
};

/** Trả danh sách tên biến bị lỗi (không quan tâm thứ tự). */
function names(errors) {
  return errors.map((error) => error.name).sort();
}

describe("validateEnv — bộ biến hợp lệ", () => {
  it("chấp nhận bộ tối thiểu và áp giá trị mặc định", () => {
    const result = validateEnv(baseEnv);

    expect(result.ok).toBe(true);
    expect(result.env.PORT).toBe(3001);
    expect(result.env.DATABASE_POOL_MAX).toBe(10);
    expect(result.env.JWT_EXPIRES_IN).toBe("15m");
    expect(result.env.JWT_REFRESH_EXPIRES_IN).toBe("7d");
    expect(result.env.SENTRY_ENVIRONMENT).toBe("development");
  });

  it("đọc PG_POOL_MAX cũ khi thiếu DATABASE_POOL_MAX", () => {
    const result = validateEnv({ ...baseEnv, PG_POOL_MAX: "25" });

    expect(result.ok).toBe(true);
    expect(result.env.DATABASE_POOL_MAX).toBe(25);
  });

  it("ưu tiên DATABASE_POOL_MAX hơn PG_POOL_MAX", () => {
    const result = validateEnv({ ...baseEnv, DATABASE_POOL_MAX: "7", PG_POOL_MAX: "25" });

    expect(result.ok).toBe(true);
    expect(result.env.DATABASE_POOL_MAX).toBe(7);
  });
});

describe("validateEnv — biến bắt buộc bị thiếu", () => {
  it("thiếu DATABASE_URL -> báo đúng tên DATABASE_URL", () => {
    const { DATABASE_URL: _omit, ...withoutDb } = baseEnv;
    const result = validateEnv(withoutDb);

    expect(result.ok).toBe(false);
    expect(names(result.errors)).toContain("DATABASE_URL");
  });

  it("thiếu JWT_SECRET -> báo đúng tên JWT_SECRET", () => {
    const { JWT_SECRET: _omit, ...withoutJwt } = baseEnv;
    const result = validateEnv(withoutJwt);

    expect(result.ok).toBe(false);
    expect(names(result.errors)).toContain("JWT_SECRET");
  });

  it("báo cả 2 tên khi thiếu cả DATABASE_URL và JWT_SECRET", () => {
    const result = validateEnv({ APP_ENV: "development" });

    expect(result.ok).toBe(false);
    expect(names(result.errors)).toEqual(["DATABASE_URL", "JWT_SECRET"]);
  });

  it("DATABASE_URL sai giao thức -> lỗi định dạng", () => {
    const result = validateEnv({ ...baseEnv, DATABASE_URL: "mysql://ncg:placeholder@localhost/ncg" });

    expect(result.ok).toBe(false);
    expect(result.errors[0].name).toBe("DATABASE_URL");
    expect(result.errors[0].reason).toContain("postgres://");
  });

  it("PORT sai kiểu -> báo lỗi PORT", () => {
    const result = validateEnv({ ...baseEnv, PORT: "ba-nghin" });

    expect(result.ok).toBe(false);
    expect(names(result.errors)).toContain("PORT");
  });
});

describe("validateEnv — JWT_SECRET ở staging/production", () => {
  it("từ chối JWT_SECRET ngắn hơn 32 ký tự ở production", () => {
    const result = validateEnv({ ...baseEnv, APP_ENV: "production", JWT_SECRET: "qua-ngan" });

    expect(result.ok).toBe(false);
    expect(result.errors[0].name).toBe("JWT_SECRET");
    expect(result.errors[0].reason).toContain("32");
  });

  it("từ chối giá trị mẫu change-me ở staging", () => {
    const result = validateEnv({
      ...baseEnv,
      APP_ENV: "staging",
      JWT_SECRET: "change-me-to-a-long-random-string-0123456789",
    });

    expect(result.ok).toBe(false);
    expect(result.errors[0].name).toBe("JWT_SECRET");
    expect(result.errors[0].reason).toContain("mẫu");
  });

  it("chấp nhận JWT_SECRET 32+ ký tự không phải giá trị mẫu ở staging", () => {
    const result = validateEnv({ ...baseEnv, APP_ENV: "staging", JWT_SECRET: JWT_OK });

    expect(result.ok).toBe(true);
    expect(result.env.SENTRY_ENVIRONMENT).toBe("staging");
  });
});

describe("loadEnvOrExit — dừng ngay khi cấu hình sai", () => {
  it("in TÊN biến thiếu ra stderr, KHÔNG in giá trị, rồi gọi exit(1)", () => {
    const exit = vi.fn();
    const writeSpy = vi.spyOn(process.stderr, "write").mockImplementation(() => true);

    const result = loadEnvOrExit({ APP_ENV: "development" }, exit);

    const output = writeSpy.mock.calls.map((call) => String(call[0])).join("");
    writeSpy.mockRestore();

    expect(result).toBeNull();
    expect(exit).toHaveBeenCalledWith(1);
    expect(output).toContain("DATABASE_URL");
    expect(output).toContain("JWT_SECRET");
    // Không được in giá trị bí mật nào.
    expect(output).not.toContain("postgresql://");
  });

  it("không lộ giá trị JWT_SECRET bị yếu khi báo lỗi", () => {
    const exit = vi.fn();
    const writeSpy = vi.spyOn(process.stderr, "write").mockImplementation(() => true);

    loadEnvOrExit(
      { ...baseEnv, APP_ENV: "production", JWT_SECRET: "bi-mat-that-cua-toi" },
      exit,
    );

    const output = writeSpy.mock.calls.map((call) => String(call[0])).join("");
    writeSpy.mockRestore();

    expect(exit).toHaveBeenCalledWith(1);
    expect(output).toContain("JWT_SECRET");
    expect(output).not.toContain("bi-mat-that-cua-toi");
  });

  it("trả về bộ biến đã kiểm tra khi hợp lệ và không gọi exit", () => {
    const exit = vi.fn();

    const env = loadEnvOrExit(baseEnv, exit);

    expect(exit).not.toHaveBeenCalled();
    expect(env.DATABASE_URL).toBe(baseEnv.DATABASE_URL);
    expect(env.PORT).toBe(3001);
  });
});
