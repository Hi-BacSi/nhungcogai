import { describe, it, expect } from "vitest";

import {
  hashPassword,
  verifyDummyPassword,
  verifyPassword,
} from "../../src/api/lib/password.js";

describe("password helper (bcryptjs)", () => {
  it("băm một chiều kèm muối ngẫu nhiên (hai lần băm khác nhau) và so khớp đúng", async () => {
    const hash1 = await hashPassword("MatKhauTest@123", 4);
    const hash2 = await hashPassword("MatKhauTest@123", 4);

    expect(hash1).not.toBe("MatKhauTest@123");
    expect(hash1).not.toBe(hash2);
    expect(await verifyPassword("MatKhauTest@123", hash1)).toBe(true);
    expect(await verifyPassword("SaiMatKhau", hash1)).toBe(false);
  });

  it("chạy verifyDummyPassword luôn trả false và từ chối chuỗi rỗng khi hash", async () => {
    await expect(hashPassword("", 4)).rejects.toThrow();
    expect(await verifyDummyPassword("bat-ky")).toBe(false);
    expect(await verifyPassword("", "$2a$04$invalid")).toBe(false);
  });
});
