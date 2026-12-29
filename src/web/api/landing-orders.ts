import type { LandingOrderValues } from "@/lib/landing-zalo";

export interface LandingOrderSubmitResult {
  ok: boolean;
  status: number;
  code?: string;
  message: string;
}

const NETWORK_FALLBACK_MESSAGE =
  "Không kết nối được máy chủ lúc này. Vui lòng sao chép đơn bên dưới gửi Zalo hoặc gọi 0911 682 786.";

export async function submitLandingOrder(
  values: LandingOrderValues,
  website = "",
): Promise<LandingOrderSubmitResult> {
  try {
    const res = await fetch("/api/public/landing-orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        package_id: values.packageId,
        delivery_method: values.deliveryMethod,
        name: values.name,
        phone: values.phone,
        address: values.address,
        website,
      }),
    });
    const data = (await res.json().catch(() => null)) as {
      code?: string;
      message?: string;
    } | null;
    return {
      ok: res.ok,
      status: res.status,
      code: data?.code,
      message: data?.message || NETWORK_FALLBACK_MESSAGE,
    };
  } catch {
    return { ok: false, status: 0, code: "APP-000", message: NETWORK_FALLBACK_MESSAGE };
  }
}
