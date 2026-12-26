export interface CatalogValidationError {
  code: string;
  message: string;
}

const CODE_REGEX = /^[A-Z0-9_]{2,40}$/;
const MAX_NAME_LENGTH = 150;
const MAX_UNIT_LENGTH = 30;

/** Chuẩn hóa mã nguyên liệu khớp rule Backend (`normalizeCode`). */
export function normalizeIngredientCode(raw: string): string {
  return String(raw ?? "").trim().toUpperCase();
}

/** Kiểm tra dữ liệu form thêm/sửa danh mục nguyên liệu khớp rule Backend. */
export function validateCatalogInput(
  mode: "create" | "edit",
  input: { code?: string; name: string; unit: string },
): CatalogValidationError | null {
  if (mode === "create") {
    const code = normalizeIngredientCode(input.code ?? "");
    if (!code) return { code: "VAL-001", message: "Vui lòng nhập mã nguyên liệu." };
    if (!CODE_REGEX.test(code)) {
      return {
        code: "VAL-001",
        message: "Mã nguyên liệu chỉ gồm chữ in hoa, số và dấu gạch dưới (2–40 ký tự).",
      };
    }
  }
  const name = input.name.trim();
  if (!name) return { code: "VAL-001", message: "Vui lòng nhập tên nguyên liệu." };
  if (name.length > MAX_NAME_LENGTH) {
    return { code: "VAL-001", message: "Tên nguyên liệu tối đa 150 ký tự." };
  }
  const unit = input.unit.trim();
  if (!unit) return { code: "VAL-001", message: "Vui lòng nhập đơn vị tính." };
  if (unit.length > MAX_UNIT_LENGTH) {
    return { code: "VAL-001", message: "Đơn vị tính tối đa 30 ký tự." };
  }
  return null;
}
