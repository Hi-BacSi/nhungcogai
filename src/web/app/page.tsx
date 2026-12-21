import { redirect } from "next/navigation";

/**
 * Trang gốc (`/`): chuyển hướng tạm thời (HTTP 307) sang `/login` (`SCR-01`).
 * Dùng `redirect` (không dùng `permanentRedirect`) để tránh trình duyệt cache cứng
 * khi nâng cấp `/` thành màn hình Tổng quan ở phiên bản sau.
 */
export default function HomePage() {
  redirect("/login");
}
