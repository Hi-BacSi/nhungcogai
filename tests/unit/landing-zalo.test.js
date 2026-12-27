import { describe, expect, it } from "vitest";

import {
  buildZaloOrderMessage,
  normalizeVietnamPhone,
  validateOrderForm,
} from "../../src/web/lib/landing-zalo.ts";

describe("Checklist Landing Page — Tiện ích đặt hàng Zalo", () => {
  it("normalizeVietnamPhone chuẩn hóa +84, 84 và ký tự ngăn cách về 10 số bắt đầu bằng 0", () => {
    expect(normalizeVietnamPhone("0911 682 786")).toBe("0911682786");
    expect(normalizeVietnamPhone("+84 911-682-786")).toBe("0911682786");
    expect(normalizeVietnamPhone("84.911.682.786")).toBe("0911682786");
    expect(normalizeVietnamPhone("(0911) 682 786")).toBe("0911682786");
  });

  it("validateOrderForm báo lỗi tiếng Việt đúng từng trường khi thiếu hoặc sai định dạng", () => {
    const emptyErr = validateOrderForm(
      { packageId: "combo-10", name: "", phone: "", address: "" },
      "order",
    );
    expect(emptyErr.name).toContain("Vui lòng nhập tên");
    expect(emptyErr.phone).toContain("10 chữ số");
    expect(emptyErr.address).toContain("Vui lòng nhập địa chỉ");

    const badPhone = validateOrderForm(
      { packageId: "single", name: "An", phone: "12345", address: "123 Lê Lợi" },
      "order",
    );
    expect(badPhone.phone).toBeDefined();

    const trialErr = validateOrderForm(
      { packageId: "", name: "Minh Anh", phone: "0911682786", address: "209 Đường số 8" },
      "trial",
    );
    expect(trialErr).toEqual({});
  });

  it("buildZaloOrderMessage tạo tin nhắn đủ Gói chọn, Tên, Số Zalo/SĐT, Địa chỉ", () => {
    const msg = buildZaloOrderMessage(
      {
        packageId: "combo-20",
        name: "  Minh Anh ",
        phone: "+84 911 682 786",
        address: "209 Đường số 8, Phường 11, Gò Vấp, TPHCM",
      },
      "order",
    );
    expect(msg).toContain("Combo 20 Hũ");
    expect(msg).toContain("180.000 đ");
    expect(msg).toContain("Tên: Minh Anh");
    expect(msg).toContain("Số Zalo/SĐT: 0911682786");
    expect(msg).toContain("Địa chỉ: 209 Đường số 8, Phường 11, Gò Vấp, TPHCM");
  });

  it("buildZaloOrderMessage ở chế độ dùng thử 2 hũ có nhãn ưu đãi riêng", () => {
    const msg = buildZaloOrderMessage(
      {
        packageId: "",
        name: "Lan",
        phone: "0911682786",
        address: "Quận 1, TPHCM",
      },
      "trial",
    );
    expect(msg).toContain("Ưu đãi dùng thử 2 hũ");
    expect(msg).toContain("Tên: Lan");
    expect(msg).toContain("Địa chỉ: Quận 1, TPHCM");
  });
});
