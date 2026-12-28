import {
  DELIVERY_METHODS,
  LANDING_ADDRESS_BL,
  LANDING_ADDRESS_SG,
  LANDING_TEL_URL,
  LANDING_ZALO_URL,
  PRICING_PACKAGES,
} from "./landing-data";

export type LandingDeliveryMethod = (typeof DELIVERY_METHODS)[number]["id"];

export interface LandingOrderValues {
  packageId: string;
  deliveryMethod: LandingDeliveryMethod;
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

export interface LandingLeadValues {
  name: string;
  phone: string;
}

export interface LandingLeadErrors {
  name?: string;
  phone?: string;
}

export { LANDING_ADDRESS_BL, LANDING_ADDRESS_SG, LANDING_TEL_URL, LANDING_ZALO_URL };

export function normalizeVietnamPhone(raw: string): string {
  let s = String(raw ?? "")
    .trim()
    .replace(/[\s.\-()]/g, "");
  if (s.startsWith("+84")) s = "0" + s.slice(3);
  else if (s.startsWith("84") && s.length === 11) s = "0" + s.slice(2);
  return s;
}

export function getPackageDisplayLabel(packageId: string): string {
  const pkg = PRICING_PACKAGES.find((item) => item.id === packageId);
  if (!pkg) return "";
  const unit = pkg.priceUnit ? ` ${pkg.priceUnit}` : "";
  const note = pkg.note ? ` (${pkg.note})` : "";
  return `${pkg.name}${note} — ${pkg.priceLabel}${unit}`;
}

export function getDeliveryMethodLabel(method: LandingDeliveryMethod): string {
  return DELIVERY_METHODS.find((m) => m.id === method)?.label ?? method;
}

export function validateNameField(name: string): string | undefined {
  if (name.trim().length < 2) {
    return "Vui lòng nhập tên của bạn (tối thiểu 2 ký tự).";
  }
  return undefined;
}

export function validatePhoneField(phone: string): string | undefined {
  if (!/^0\d{9}$/.test(normalizeVietnamPhone(phone))) {
    return "Vui lòng nhập số Zalo/SĐT gồm 10 chữ số bắt đầu bằng 0.";
  }
  return undefined;
}

export function validateOrderField(
  field: keyof LandingOrderValues,
  values: LandingOrderValues,
): string | undefined {
  if (field === "packageId") {
    if (!PRICING_PACKAGES.some((p) => p.id === values.packageId)) {
      return "Vui lòng chọn gói sản phẩm.";
    }
    return undefined;
  }
  if (field === "name") return validateNameField(values.name);
  if (field === "phone") return validatePhoneField(values.phone);
  if (field === "address" && values.deliveryMethod === "delivery") {
    if (values.address.trim().length < 5) {
      return "Vui lòng nhập địa chỉ giao hàng (tối thiểu 5 ký tự).";
    }
  }
  return undefined;
}

export function validateOrderForm(values: LandingOrderValues): LandingOrderErrors {
  const errors: LandingOrderErrors = {};
  const fields: (keyof LandingOrderValues)[] =
    values.deliveryMethod === "delivery"
      ? ["packageId", "name", "phone", "address"]
      : ["packageId", "name", "phone"];
  for (const field of fields) {
    const err = validateOrderField(field, values);
    if (err && field !== "deliveryMethod") errors[field] = err;
  }
  return errors;
}

export function validateLeadForm(values: LandingLeadValues): LandingLeadErrors {
  const errors: LandingLeadErrors = {};
  const nameErr = validateNameField(values.name);
  const phoneErr = validatePhoneField(values.phone);
  if (nameErr) errors.name = nameErr;
  if (phoneErr) errors.phone = phoneErr;
  return errors;
}

export function buildZaloOrderMessage(values: LandingOrderValues): string {
  const lines = [
    "Xin chào Những Cô Gái, mình muốn đặt Sữa chua nếp cẩm:",
    `- Gói chọn: ${getPackageDisplayLabel(values.packageId)}`,
    `- Hình thức nhận: ${getDeliveryMethodLabel(values.deliveryMethod)}`,
    `- Tên: ${values.name.trim()}`,
    `- Số Zalo/SĐT: ${normalizeVietnamPhone(values.phone)}`,
  ];
  if (values.deliveryMethod === "delivery") {
    lines.push(`- Địa chỉ: ${values.address.trim()}`);
  }
  return lines.join("\n");
}

export function buildZaloLeadMessage(values: LandingLeadValues): string {
  return [
    "Xin chào Những Cô Gái, cho mình nhận miễn phí Cẩm nang 5 dấu hiệu sạch lành nhé!",
    `- Tên: ${values.name.trim()}`,
    `- Số Zalo/SĐT: ${normalizeVietnamPhone(values.phone)}`,
    "- Mã quà tặng: KHACHMOI",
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
