import { describe, it, expect } from "vitest";

import {
  generateRefreshToken,
  hashRefreshToken,
  parseDurationMs,
  signAccessJwt,
  verifyAccessJwt,
} from "../../src/api/lib/jwt.js";

const SECRET_A = "secret-a-toi-thieu-32-ky-tu-de-test-jwt-123";
const SECRET_B = "secret-b-moi-khi-xoay-khoa-bi-lo-4567890";

describe("jwt helper (ADR 002)", () => {
  it("ký và xác thực Access JWT HS256 với payload tối giản { sub, sid }", async () => {
    const nowMs = Date.UTC(2026, 11, 18, 9, 0, 0);
    const token = await signAccessJwt({
      userId: 7,
      sessionId: 42,
      jwtSecret: SECRET_A,
      expiresIn: "15m",
      nowMs,
    });

    const verified = await verifyAccessJwt({
      token,
      jwtSecret: SECRET_A,
      nowMs: nowMs + 60_000,
    });

    expect(verified).toMatchObject({ userId: "7", sessionId: "42" });
  });

  it("từ chối Access JWT hết hạn hoặc khi đổi khóa ký JWT_SECRET", async () => {
    const nowMs = Date.UTC(2026, 11, 18, 9, 0, 0);
    const token = await signAccessJwt({
      userId: 7,
      sessionId: 42,
      jwtSecret: SECRET_A,
      expiresIn: "15m",
      nowMs,
    });

    const expired = await verifyAccessJwt({
      token,
      jwtSecret: SECRET_A,
      nowMs: nowMs + 16 * 60 * 1000,
    });
    expect(expired).toBeNull();

    const wrongKey = await verifyAccessJwt({
      token,
      jwtSecret: SECRET_B,
      nowMs: nowMs + 1000,
    });
    expect(wrongKey).toBeNull();
  });

  it("sinh Refresh Token ngẫu nhiên và băm SHA-256 nhất quán", () => {
    const t1 = generateRefreshToken();
    const t2 = generateRefreshToken();

    expect(t1).toHaveLength(64);
    expect(t1).not.toBe(t2);
    expect(hashRefreshToken(t1)).toBe(hashRefreshToken(t1));
    expect(hashRefreshToken(t1)).toHaveLength(64);
  });

  it("chuyển đổi chuỗi thời lượng sang mili-giây chính xác", () => {
    expect(parseDurationMs("15m", 0)).toBe(15 * 60 * 1000);
    expect(parseDurationMs("7d", 0)).toBe(7 * 24 * 60 * 60 * 1000);
  });
});
