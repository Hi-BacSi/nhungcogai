import { describe, expect, it } from "vitest";

import {
  normalizeIngredientCode,
  validateCatalogInput,
} from "../../src/web/components/features/ingredients/ingredient-catalog-validation.ts";

describe("Checklist v1.7.1 — Validate danh mục nguyên liệu", () => {
  it("normalizeIngredientCode chuẩn hóa khoảng trắng và chữ thường sang in hoa", () => {
    expect(normalizeIngredientCode("  sua_tuoi ")).toBe("SUA_TUOI");
    expect(normalizeIngredientCode("duong2")).toBe("DUONG2");
  });

  it("báo VAL-001 khi thiếu code/name/unit hoặc sai định dạng code ở chế độ tạo", () => {
    expect(validateCatalogInput("create", { code: "", name: "Đường", unit: "kg" })?.code).toBe("VAL-001");
    expect(validateCatalogInput("create", { code: "DUONG", name: "  ", unit: "kg" })?.code).toBe("VAL-001");
    expect(validateCatalogInput("create", { code: "DUONG", name: "Đường", unit: "" })?.code).toBe("VAL-001");
    expect(validateCatalogInput("create", { code: "a", name: "Đường", unit: "kg" })?.code).toBe("VAL-001");
    expect(validateCatalogInput("create", { code: "DUONG 1", name: "Đường", unit: "kg" })?.code).toBe("VAL-001");
    expect(validateCatalogInput("create", { code: "ĐƯỜNG", name: "Đường", unit: "kg" })?.code).toBe("VAL-001");
    expect(validateCatalogInput("create", { code: "A".repeat(41), name: "Đường", unit: "kg" })?.code).toBe("VAL-001");
    expect(validateCatalogInput("create", { code: "DUONG", name: "A".repeat(151), unit: "kg" })?.code).toBe("VAL-001");
    expect(validateCatalogInput("create", { code: "DUONG", name: "Đường", unit: "B".repeat(31) })?.code).toBe("VAL-001");
  });

  it("chấp nhận đầu vào hợp lệ khi tạo mới (tự chuẩn hóa mã)", () => {
    expect(validateCatalogInput("create", { code: "sua_tuoi", name: "Sữa tươi", unit: "hộp" })).toBeNull();
  });

  it("kiểm tra tên/ĐVT ở chế độ sửa không đòi mã code và chấp nhận đổi trạng thái", () => {
    expect(validateCatalogInput("edit", { name: "", unit: "kg" })?.code).toBe("VAL-001");
    expect(validateCatalogInput("edit", { name: "Đường", unit: " " })?.code).toBe("VAL-001");
    expect(validateCatalogInput("edit", { name: "Đường trắng", unit: "kg" })).toBeNull();
  });
});
