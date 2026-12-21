"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useCallback, type ReactNode } from "react";

import { getMe, logout, type MeResponse } from "../../api/auth";
import { Button } from "../../components/ui/Button";
import { ApiError } from "../../api/client";
import { Alert } from "../../components/ui/Alert";

interface SidebarItem {
  id: string;
  label: string;
  href?: string;
  roles: string[];
  requireAllRoles?: string[];
  comingSoon?: boolean;
}

const SIDEBAR_ITEMS: SidebarItem[] = [
  {
    id: "SCR-05",
    label: "Đơn hàng",
    href: "/don-hang",
    roles: ["ADMIN", "SALE_CSKH", "BRANCH_OPS", "ACCOUNTANT"],
  },
  {
    id: "SCR-10",
    label: "Bán tại quầy (POS)",
    href: "/don-hang/tao?mode=pos",
    roles: ["ADMIN"],
    requireAllRoles: ["SALE_CSKH", "BRANCH_OPS"],
  },
  {
    id: "SCR-04",
    label: "Tồn kho tủ lạnh FEFO",
    href: "/ton-kho",
    roles: ["ADMIN", "SALE_CSKH", "BRANCH_OPS", "ACCOUNTANT"],
  },
  {
    id: "SCR-03",
    label: "Mẻ nấu & Nhập lô",
    href: "/me-nau",
    roles: ["ADMIN", "BRANCH_OPS", "ACCOUNTANT"],
  },
  {
    id: "SCR-08",
    label: "Giao hàng & Thu tiền",
    href: "/giao-hang",
    roles: ["ADMIN", "SHIPPER", "BRANCH_OPS", "ACCOUNTANT"],
  },
  {
    id: "SCR-02",
    label: "Sản phẩm & Combo",
    href: "/san-pham",
    roles: ["ADMIN", "SALE_CSKH", "ACCOUNTANT"],
  },
  {
    id: "SCR-09",
    label: "Báo cáo Lãi lỗ",
    href: "/bao-cao",
    roles: ["ADMIN", "ACCOUNTANT"],
  },
  {
    id: "SCR-11",
    label: "Hao hụt & Xuất không thu tiền",
    href: "/hao-hut",
    roles: ["ADMIN", "BRANCH_OPS", "ACCOUNTANT"],
  },
  {
    id: "SCR-12",
    label: "Sổ quỹ & Nộp tiền thu hộ",
    href: "/quy-chi-nhanh",
    roles: ["ADMIN", "ACCOUNTANT", "BRANCH_OPS", "SHIPPER"],
  },
  {
    id: "SCR-13",
    label: "Chi phí Vận hành chi nhánh",
    href: "/chi-phi",
    roles: ["ADMIN", "BRANCH_OPS", "ACCOUNTANT"],
  },
  {
    id: "SCR-14",
    label: "Chi phí Marketing",
    href: "/chi-phi-marketing",
    roles: ["ADMIN", "ACCOUNTANT"],
  },
];

/**
 * Khung giao diện vận hành nội bộ sau đăng nhập (Sidebar trái khớp wireframe).
 * Ẩn nút/menu chỉ giúp gọn mắt — mọi chặn quyền thật nằm tại `src/api`.
 */
export default function AdminLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [me, setMe] = useState<MeResponse | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [sessionError, setSessionError] = useState<
    { code: string | null; message: string } | null
  >(null);
  const mountedRef = useRef(true);

  const verifySession = useCallback(async () => {
    setCheckingSession(true);
    setSessionError(null);
    try {
      const res = await getMe({ skipUnauthorizedRedirect: true });
      if (!mountedRef.current) return;
      setMe(res);
      setCheckingSession(false);
    } catch (err) {
      if (!mountedRef.current) return;
      if (err instanceof ApiError && (err.status === 401 || err.code === "AUTH-001")) {
        router.replace("/login");
        return;
      }
      setSessionError({
        code: err instanceof ApiError ? err.code : "APP-000",
        message:
          err instanceof ApiError
            ? err.message
            : "Máy chủ đang trục trặc, vui lòng thử lại sau một chút.",
      });
      setCheckingSession(false);
    }
  }, [router]);

  // Kiểm tra phiên đăng nhập ban đầu (dùng skipUnauthorizedRedirect=true để không tự /
  // login?reason=expired khi chưa từng đăng nhập).
  useEffect(() => {
    mountedRef.current = true;
    void verifySession();
    return () => {
      mountedRef.current = false;
    };
  }, [verifySession]);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await logout();
    } catch {
      // Bỏ qua lỗi mạng khi đăng xuất, vẫn chuyển về màn hình đăng nhập.
    } finally {
      setLoggingOut(false);
      router.push("/login");
    }
  }

  const userRoleCodes = new Set<string>((me?.roles ?? []).map((r) => r.role_code));
  const isShipperOnly = userRoleCodes.size === 1 && userRoleCodes.has("SHIPPER");
  const visibleItems = SIDEBAR_ITEMS.filter((item) => {
    if (userRoleCodes.size === 0) return true;
    const matchesAny = item.roles.some((code) => userRoleCodes.has(code));
    const matchesAll =
      Boolean(item.requireAllRoles?.length) &&
      item.requireAllRoles!.every((code) => userRoleCodes.has(code));
    return matchesAny || matchesAll;
  });

  const scopeLabel = me
    ? me.roles.some((r) => r.scope_type === "GLOBAL")
      ? "Toàn hệ thống (SG / BL)"
      : me.allowed_branches.map((b) => b.name).join(", ") || "Chưa gán chi nhánh"
    : "";

  // Trước khi có phiên hợp lệ (checkingSession=true) hoặc lỗi, chỉ render màn hình chờ.
  if (checkingSession || (!me && !sessionError)) {
    return (
      <div
        className="min-h-screen lg:flex"
        style={{ backgroundColor: "#f5f5f4" }}
      >
        {/* Màn hình chờ tối giản — không render Sidebar, không mount children */}
        <main
          className="min-w-0 flex-1 px-4 py-6 lg:px-8"
          style={{ backgroundColor: "#f5f5f4" }}
        >
          <p
            role="status"
            style={{
              color: "var(--color-text-muted)",
              fontSize: "var(--text-caption)",
            }}
          >
            Đang kiểm tra phiên đăng nhập...
          </p>
        </main>
      </div>
    );
  }

  // Nếu đã có lỗi phiên (ví dụ mất mạng trong lúc thao tác) -> hiển thị card lỗi kèm nút Thử lại.
  if (!me && sessionError) {
    return (
      <div
        className="min-h-screen lg:flex"
        style={{ backgroundColor: "#f5f5f4" }}
      >
        <main
          className="min-w-0 flex-1 px-4 py-6 lg:px-8"
          style={{ backgroundColor: "#f5f5f4" }}
        >
          <Alert
            variant="error"
            code={sessionError.code}
            message={sessionError.message}
            onRetry={() => void verifySession()}
          />
        </main>
      </div>
    );
  }

  return (
    <div
      className="min-h-screen lg:flex"
      style={{ backgroundColor: "#f5f5f4" }}
    >
      {/* Sidebar trái trên desktop / Thanh gọn trên mobile */}
      <aside
        className="flex flex-col justify-between lg:min-h-screen lg:w-64 lg:shrink-0"
        style={{
          backgroundColor: "var(--color-bg)",
          borderRight: "1px solid var(--color-border)",
          borderBottom: "1px solid var(--color-border)",
        }}
      >
        <div className="flex flex-col p-4" style={{ gap: "var(--space-md)" }}>
          <Link
            href={isShipperOnly ? "/giao-hang" : "/don-hang"}
            prefetch={false}
            className="flex items-center pb-3"
            style={{
              gap: "var(--space-md)",
              borderBottom: "1px solid var(--color-border)",
            }}
          >
            <img
              src="/logo.jpg"
              alt="Logo Những Cô Gái"
              className="h-10 w-10 rounded-full object-cover"
              style={{ border: "1px solid var(--color-border)" }}
            />
            <div>
              <p
                className="font-script text-[24px] leading-none"
                style={{ color: "var(--color-primary)" }}
              >
                Những Cô Gái
              </p>
              <p
                style={{
                  color: "var(--color-text-muted)",
                  fontSize: "var(--text-caption)",
                }}
              >
                Vận hành Nội bộ · Bản đầu
              </p>
            </div>
          </Link>

          <p
            className="px-2 pt-1 font-semibold uppercase tracking-wide"
            style={{
              color: "var(--color-text-muted)",
              fontSize: "11px",
            }}
          >
            Phân hệ Bản đầu
          </p>

          <nav
            aria-label="Điều hướng chính"
            className="flex flex-wrap gap-1.5 lg:flex-col"
          >
            {visibleItems.map((item) => {
              const itemPath = item.href ? item.href.split("?")[0] : "";
              const isActive =
                Boolean(itemPath) &&
                (pathname === itemPath || pathname.startsWith(`${itemPath}/`));

              if (item.comingSoon || !item.href) {
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled
                    aria-disabled="true"
                    className="ncg-touch-target flex items-center justify-between px-3 py-2 text-left opacity-60"
                    style={{
                      borderRadius: "var(--radius-control)",
                      color: "var(--color-text-muted)",
                      backgroundColor: "transparent",
                      cursor: "not-allowed",
                    }}
                  >
                    <span className="text-sm font-medium">{item.label}</span>
                    <span
                      className="ml-2 rounded px-1.5 py-0.5 text-[11px]"
                      style={{
                        border: "1px solid var(--color-border)",
                        color: "var(--color-text-muted)",
                      }}
                    >
                      Sắp mở
                    </span>
                  </button>
                );
              }

              return (
                <Link
                  key={item.id}
                  href={item.href}
                  prefetch={false}
                  className="ncg-touch-target flex items-center justify-between px-3 py-2 text-sm"
                  style={{
                    borderRadius: "var(--radius-control)",
                    color: isActive ? "var(--color-primary)" : "var(--color-text)",
                    backgroundColor: isActive ? "#faf7f2" : "transparent",
                    border: isActive ? "1px solid #fdba74" : "1px solid transparent",
                    fontWeight: isActive ? 600 : 500,
                  }}
                >
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div
          className="flex flex-col gap-3 p-4"
          style={{ borderTop: "1px solid var(--color-border)" }}
        >
          {me && (
            <div
              className="rounded p-3"
              style={{
                backgroundColor: "#faf7f2",
                border: "1px solid var(--color-border)",
                borderRadius: "var(--radius-control)",
              }}
            >
              <p
                className="font-semibold"
                style={{ color: "var(--color-text)", fontSize: "var(--text-body)" }}
              >
                {me.user.full_name}
              </p>
              <p
                className="mt-1"
                style={{
                  color: "var(--color-text-muted)",
                  fontSize: "var(--text-caption)",
                }}
              >
                Chức vụ: {me.roles.map((r) => r.role_name).join(" + ")}
              </p>
              <p
                style={{
                  color: "var(--color-text-muted)",
                  fontSize: "var(--text-caption)",
                }}
              >
                Phạm vi: {scopeLabel}
              </p>
            </div>
          )}

          <Button
            variant="secondary"
            loading={loggingOut}
            loadingText="Đang thoát..."
            onClick={handleLogout}
          >
            Đăng xuất
          </Button>
        </div>
      </aside>

      <main className="min-w-0 flex-1 px-4 py-6 lg:px-8">{children}</main>
    </div>
  );
}