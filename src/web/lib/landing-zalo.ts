import {
  LANDING_ADDRESS,
  LANDING_TEL_URL,
  LANDING_ZALO_URL,
  PRICING_PACKAGES,
} from "./landing-data";

export type LandingOrderMode = "order" | "trial";

export interface LandingOrderValues {
  packageId: string;
  name: string;
  phone: string;
  address: string;
}

export interface LandingOrderErrors {
  packageId?: string;
  name?: string;
  phone?: string;
  address?: string;
}

export const TRIAL_PACKAGE_LABEL = "Ưu đãi dùng thử 2 hũ miễn phí ship";

export { LANDING_ADDRESS, LANDING_TEL_URL, LANDING_ZALO_URL };

export function normalizeVietnamPhone(raw: string): string {
  let s = String(raw ?? "")
    .trim()
    .replace(/[\s.\-()]/g, "");
  if (s.startsWith("+84")) {
    s = "0" + s.slice(3);
  } else if (s.startsWith("84") && s.length === 11) {
    s = "0" + s.slice(2);
  }
  return s;
}

export function getPackageDisplayLabel(packageId: string, mode: LandingOrderMode): string {
  if (mode === "trial") {
    return TRIAL_PACKAGE_LABEL;
  }
  const pkg = PRICING_PACKAGES.find((item) => item.id === packageId);
  if (!pkg) return "";
  const unit = pkg.priceUnit ? ` ${pkg.priceUnit}` : "";
  return `${pkg.name} — ${pkg.priceLabel}${unit}`;
}

export function validateOrderField(
  field: keyof LandingOrderValues,
  values: LandingOrderValues,
  mode: LandingOrderMode,
): string | undefined {
  if (field === "packageId") {
    if (mode === "trial") return undefined;
    if (!values.packageId || !PRICING_PACKAGES.some((p) => p.id === values.packageId)) {
      return "Vui lòng chọn gói sản phẩm.";
    }
    return undefined;
  }
  if (field === "name") {
    if (values.name.trim().length < 2) {
      return "Vui lòng nhập tên của bạn (tối thiểu 2 ký tự).";
    }
    return undefined;
  }
  if (field === "phone") {
    const normalized = normalizeVietnamPhone(values.phone);
    if (!/^0\d{9}$/.test(normalized)) {
      return "Vui lòng nhập số Zalo/SĐT gồm 10 chữ số bắt đầu bằng 0.";
    }
    return undefined;
  }
  if (field === "address") {
    if (values.address.trim().length < 5) {
      return "Vui lòng nhập địa chỉ giao hàng (tối thiểu 5 ký tự).";
    }
    return undefined;
  }
  return undefined;
}

export function validateOrderForm(
  values: LandingOrderValues,
  mode: LandingOrderMode,
): LandingOrderErrors {
  const errors: LandingOrderErrors = {};
  const fields: (keyof LandingOrderValues)[] =
    mode === "trial" ? ["name", "phone", "address"] : ["packageId", "name", "phone", "address"];

  for (const field of fields) {
    const err = validateOrderField(field, values, mode);
    if (err) errors[field] = err;
  }
  return errors;
}

export function buildZaloOrderMessage(
  values: LandingOrderValues,
  mode: LandingOrderMode,
): string {
  const pkgLabel = getPackageDisplayLabel(values.packageId, mode);
  const phone = normalizeVietnamPhone(values.phone);
  return [
    "Xin chào Những Cô Gái, mình muốn đặt Sữa chua nếp cẩm:",
    `- Gói chọn: ${pkgLabel}`,
    `- Tên: ${values.name.trim()}`,
    `- Số Zalo/SĐT: ${phone}`,
    `- Địa chỉ: ${values.address.trim()}`,
  ].join("\n");
}

export async function copyTextSafely(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

export function openZaloSafely(url: string = LANDING_ZALO_URL): void {
  try {
    if (typeof window !== "undefined") {
      window.open(url, "_blank", "noopener,noreferrer");
    }
  } catch {
    // Trình duyệt chặn popup -> người dùng dùng khung ZaloFallbackBox
  }
}
