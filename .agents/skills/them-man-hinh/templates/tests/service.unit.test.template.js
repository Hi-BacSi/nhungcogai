/**
 * Template Unit Test (Service) — Đặt tại `tests/unit/<domain>.service.test.js`
 * Dùng Vitest, mock repository trong bộ nhớ, kiểm tra luật nghiệp vụ & AppError.
 */

import { describe, expect, it, vi } from "vitest";
import { AppError } from "../../src/api/loi.js";

describe("<domain>Service", () => {
  it("ném 403 AUTH-002 khi truy cập ngoài phạm vi chi nhánh", async () => {
    const repo = {
      listItems: vi.fn(),
      withTransaction: vi.fn(async (fn) => fn({})),
    };
    expect(repo).toBeDefined();
    expect(new AppError("AUTH-002").code).toBe("AUTH-002");
  });
});
