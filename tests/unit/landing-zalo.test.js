import { describe, expect, it } from "vitest";

import {
  buildZaloLeadMessage,
  buildZaloOrderMessage,
  normalizeVietnamPhone,
  validateLeadForm,
  validateOrderForm,
} from "../../src/web/lib/landing-zalo.ts";

describe("Checklist Landing Page v7 — Tiện ích đặt hàng & Cẩm nang Zalo", () => {
  it("normalizeVietnamPhone chuẩn hóa +84, 84 và ký tự ngăn cách về 10 số bắt đầu bằng 0", () => {
    expect(normalizeVietnamPhone("0911 682 786")).toBe("0911682786");
    expect(normalizeVietnamPhone("+84 911-682-786")).toBe("0911682786");
    expect(normalizeVietnamPhone("84.911.682.786")).toBe("0911682786");
    expect(normalizeVietnamPhone("(0911) 682 786")).toBe("0911682786");
  });

  it("validateOrderForm bắt địa chỉ khi giao tận nơi và bỏ qua khi nhận tại quầy", () => {
    const deliveryErr = validateOrderForm({
      packageId: "combo-10",
      deliveryMethod: "delivery",
      name: "Minh Anh",
      phone: "0911682786",
      address: "",
    });
    expect(deliveryErr.address).toContain("Vui lòng nhập địa chỉ");

    const pickupSgErr = validateOrderForm({
      packageId: "combo-10",
      deliveryMethod: "pickup-sg",
      name: "Minh Anh",
      phone: "0911682786",
      address: "",
    });
    expect(pickupSgErr).toEqual({});

    const pickupBlErr = validateOrderForm({
      packageId: "single",
      deliveryMethod: "pickup-bl",
      name: "Lan",
      phone: "+84912682786",
      address: "",
    });
    expect(pickupBlErr).toEqual({});
  });

  it("validateLeadForm kiểm tra Tên và Số Zalo bắt buộc", () => {
    const emptyErr = validateLeadForm({ name: "M", phone: "123" });
    expect(emptyErr.name).toContain("Vui lòng nhập tên");
    expect(emptyErr.phone).toContain("10 chữ số");
    expect(validateLeadForm({ name: "Minh Anh", phone: "0911682786" })).toEqual({});
  });

  it("buildZaloOrderMessage và buildZaloLeadMessage tạo đủ thông tin chuẩn", () => {
    const orderMsg = buildZaloOrderMessage({
      packageId: "combo-20",
      deliveryMethod: "delivery",
      name: " Minh Anh ",
      phone: "+84 911 682 786",
      address: "209 Đường số 8, P.11, Gò Vấp",
    });
    expect(orderMsg).toContain("Combo 20 hũ");
    expect(orderMsg).toContain("Thành 23 hũ");
    expect(orderMsg).toContain("180.000 đ");
    expect(orderMsg).toContain("Giao lạnh tận nơi");
    expect(orderMsg).toContain("Tên: Minh Anh");
    expect(orderMsg).toContain("Số Zalo/SĐT: 0911682786");
    expect(orderMsg).toContain("Địa chỉ: 209 Đường số 8, P.11, Gò Vấp");

    const pickupMsg = buildZaloOrderMessage({
      packageId: "combo-10",
      deliveryMethod: "pickup-bl",
      name: "Lan",
      phone: "0911682786",
      address: "",
    });
    expect(pickupMsg).toContain("Nhận tại quầy Bảo Lộc");
    expect(pickupMsg).not.toContain("Địa chỉ:");

    const leadMsg = buildZaloLeadMessage({ name: "Lan", phone: "0911 682 786" });
    expect(leadMsg).toContain("Cẩm nang 5 dấu hiệu sạch lành");
    expect(leadMsg).toContain("KHACHMOI");
    expect(leadMsg).toContain("0911682786");
  });
});
