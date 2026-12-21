"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import type { MeResponse } from "@/api/auth";
import { Button } from "@/components/ui/Button";
import { NavIcon, type NavIconName } from "@/components/ui/NavIcons";

interface SidebarItem {
  id: string;
  label: string;
  href: string;
  icon: NavIconName;
  roles: string[];
  requireAllRoles?: string[];
  activePaths?: string[];
  matchPosQuery?: boolean;
}

interface SidebarGroup {
  id: "sales" | "inventory" | "finance";
  label: string;
  items: SidebarItem[];
}

const SIDEBAR_GROUPS: SidebarGroup[] = [
  {
    id: "sales",
    label: "Bán hàng",
    items: [
      {
        id: "SCR-05",
        label: "Đơn hàng",
        href: "/don-hang",
        icon: "orders",
        roles: ["ADMIN", "SALE_CSKH", "BRANCH_OPS", "ACCOUNTANT"],
      },
      {
        id: "SCR-10",
        label: "Bán tại quầy (POS)",
        href: "/don-hang/tao?mode=pos",
        icon: "pos",
        roles: ["ADMIN"],
        requireAllRoles: ["SALE_CSKH", "BRANCH_OPS"],
        matchPosQuery: true,
      },
      {
        id: "SCR-08",
        label: "Giao hàng & Thu hộ",
        href: "/giao-hang",
        icon: "delivery",
        roles: ["ADMIN", "SHIPPER", "BRANCH_OPS", "ACCOUNTANT"],
      },
    ],
  },
  {
    id: "inventory",
    label: "Kho & Sản xuất",
    items: [
      {
        id: "SCR-04",
        label: "Tồn kho FEFO",
        href: "/ton-kho",
        icon: "inventory",
        roles: ["ADMIN", "SALE_CSKH", "BRANCH_OPS", "ACCOUNTANT"],
      },
      {
        id: "SCR-03",
        label: "Mẻ nấu & Nhập lô",
        href: "/me-nau",
        icon: "batch",
        roles: ["ADMIN", "BRANCH_OPS", "ACCOUNTANT"],
      },
      {
        id: "SCR-11",
        label: "Hao hụt & Xuất tặng",
        href: "/hao-hut",
        icon: "loss",
        roles: ["ADMIN", "BRANCH_OPS", "ACCOUNTANT"],
      },
      {
        id: "SCR-02",
        label: "Sản phẩm & Combo",
        href: "/san-pham",
        icon: "products",
        roles: ["ADMIN", "SALE_CSKH", "ACCOUNTANT"],
      },
    ],
  },
  {
    id: "finance",
    label: "Tài chính",
    items: [
      {
        id: "SCR-09",
        label: "Báo cáo Lãi lỗ",
        href: "/bao-cao",
        icon: "report",
        roles: ["ADMIN", "ACCOUNTANT"],
      },
      {
        id: "SCR-12",
        label: "Sổ quỹ & Nộp COD",
        href: "/quy-chi-nhanh",
        icon: "cashbook",
        roles: ["ADMIN", "ACCOUNTANT", "BRANCH_OPS", "SHIPPER"],
      },
      {
        id: "SCR-13-14",
        label: "Chi phí",
        href: "/chi-phi",
        icon: "expenses",
        roles: ["ADMIN", "BRANCH_OPS", "ACCOUNTANT"],
        activePaths: ["/chi-phi", "/chi-phi-marketing"],
      },
    ],
  },
];

const STORAGE_COLLAPSED_KEY = "ncg_sidebar_collapsed";
const STORAGE_GROUPS_KEY = "ncg_sidebar_groups";

const DEFAULT_GROUP_STATE: Record<SidebarGroup["id"], boolean> = {
  sales: true,
  inventory: true,
  finance: true,
};

function isItemActive(
  item: SidebarItem,
  pathname: string,
  isPosQuery: boolean,
): boolean {
  if (item.matchPosQuery) {
    return pathname === "/don-hang/tao" && isPosQuery;
  }
  if (item.id === "SCR-05") {
    const matchesOrders =
      pathname === "/don-hang" || pathname.startsWith("/don-hang/");
    return matchesOrders && !isPosQuery;
  }
  if (item.activePaths?.length) {
    return item.activePaths.some(
      (p) => pathname === p || pathname.startsWith(`${p}/`),
    );
  }
  const itemPath = item.href.split("?")[0];
  return pathname === itemPath || pathname.startsWith(`${itemPath}/`);
}

interface AdminSidebarProps {
  me: MeResponse;
  loggingOut: boolean;
  onLogout: () => void;
}

/**
 * Sidebar trái phân 3 nhóm accordion, gộp nhẹ 2 màn Chi phí, thu gọn desktop
 * và menu xổ gọn trên mobile. Ẩn/hiện chỉ giúp gọn mắt — chặn quyền thật ở `src/api`.
 */
export function AdminSidebar({ me, loggingOut, onLogout }: AdminSidebarProps) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [openGroups, setOpenGroups] =
    useState<Record<SidebarGroup["id"], boolean>>(DEFAULT_GROUP_STATE);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isPosQuery, setIsPosQuery] = useState(false);

  useEffect(() => {
    try {
      setCollapsed(window.localStorage.getItem(STORAGE_COLLAPSED_KEY) === "1");
      const rawGroups = window.localStorage.getItem(STORAGE_GROUPS_KEY);
      if (rawGroups) {
        const parsed = JSON.parse(rawGroups) as Partial<
          Record<SidebarGroup["id"], boolean>
        >;
        setOpenGroups({
          sales: parsed.sales ?? true,
          inventory: parsed.inventory ?? true,
          finance: parsed.finance ?? true,
        });
      }
    } catch {
      // Bỏ qua nếu localStorage không khả dụng
    }
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setIsPosQuery(
      pathname === "/don-hang/tao" && params.get("mode") === "pos",
    );
    setMobileOpen(false);
  }, [pathname]);

  const userRoleCodes = useMemo(
    () => new Set<string>(me.roles.map((r) => r.role_code)),
    [me.roles],
  );

  const isShipperOnly =
    userRoleCodes.size === 1 && userRoleCodes.has("SHIPPER");

  const visibleGroups = useMemo(() => {
    return SIDEBAR_GROUPS.map((group) => {
      const items = group.items.filter((item) => {
        if (userRoleCodes.size === 0) return true;
        const matchesAny = item.roles.some((code) => userRoleCodes.has(code));
        const matchesAll =
          Boolean(item.requireAllRoles?.length) &&
          item.requireAllRoles!.every((code) => userRoleCodes.has(code));
        return matchesAny || matchesAll;
      });
      return { ...group, items };
    }).filter((group) => group.items.length > 0);
  }, [userRoleCodes]);

  // Tự mở nhóm đang chứa trang hiện tại khi đổi đường dẫn
  useEffect(() => {
    for (const group of visibleGroups) {
      const hasActive = group.items.some((item) =>
        isItemActive(item, pathname, isPosQuery),
      );
      if (hasActive) {
        setOpenGroups((prev) => {
          if (prev[group.id]) return prev;
          const next = { ...prev, [group.id]: true };
          try {
            window.localStorage.setItem(
              STORAGE_GROUPS_KEY,
              JSON.stringify(next),
            );
          } catch {
            // bỏ qua
          }
          return next;
        });
        break;
      }
    }
  }, [pathname, isPosQuery, visibleGroups]);

  function toggleCollapsed() {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(STORAGE_COLLAPSED_KEY, next ? "1" : "0");
      } catch {
        // bỏ qua
      }
      return next;
    });
  }

  function toggleGroup(groupId: SidebarGroup["id"]) {
    setOpenGroups((prev) => {
      const next = { ...prev, [groupId]: !prev[groupId] };
      try {
        window.localStorage.setItem(STORAGE_GROUPS_KEY, JSON.stringify(next));
      } catch {
        // bỏ qua
      }
      return next;
    });
  }

  const scopeLabel = me.roles.some((r) => r.scope_type === "GLOBAL")
    ? "Toàn hệ thống (SG / BL)"
    : me.allowed_branches.map((b) => b.name).join(", ") || "Chưa gán chi nhánh";

  const roleLabel = me.roles.map((r) => r.role_name).join(" + ");

  function renderUserCard() {
    return (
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
          style={{
            color: "var(--color-text)",
            fontSize: "var(--text-body)",
          }}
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
          Chức vụ: {roleLabel}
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
    );
  }

  function renderNav(compact: boolean) {
    return (
      <nav
        aria-label="Điều hướng chính"
        className="flex flex-col"
        style={{ gap: "var(--space-sm)" }}
      >
        {visibleGroups.map((group, groupIdx) => {
          const isGroupOpen = openGroups[group.id];
          return (
            <div
              key={group.id}
              className="flex flex-col gap-1"
              style={
                groupIdx > 0
                  ? {
                      paddingTop: "var(--space-sm)",
                      borderTop: "1px solid var(--color-border)",
                    }
                  : undefined
              }
            >
              {!compact && (
                <button
                  type="button"
                  onClick={() => toggleGroup(group.id)}
                  aria-expanded={isGroupOpen}
                  className="flex w-full items-center justify-between rounded px-2 py-1 text-left font-semibold uppercase tracking-wide"
                  style={{
                    color: "var(--color-text-muted)",
                    fontSize: "11px",
                    backgroundColor: "transparent",
                    border: "none",
                    cursor: "pointer",
                  }}
                >
                  <span>{group.label}</span>
                  <NavIcon
                    name={isGroupOpen ? "chevronDown" : "chevronRight"}
                    className="h-3.5 w-3.5 opacity-70"
                  />
                </button>
              )}

              {(compact || isGroupOpen) &&
                group.items.map((item) => {
                  const isActive = isItemActive(item, pathname, isPosQuery);
                  return (
                    <Link
                      key={item.id}
                      href={item.href}
                      prefetch={false}
                      title={compact ? item.label : undefined}
                      aria-label={compact ? item.label : undefined}
                      aria-current={isActive ? "page" : undefined}
                      onClick={() => setMobileOpen(false)}
                      className={
                        compact
                          ? "ncg-touch-target flex items-center justify-center px-2 py-2"
                          : "ncg-touch-target flex items-center gap-2.5 px-3 py-2 text-sm whitespace-nowrap"
                      }
                      style={{
                        borderRadius: "var(--radius-control)",
                        color: isActive
                          ? "var(--color-primary)"
                          : "var(--color-text)",
                        backgroundColor: isActive ? "#faf7f2" : "transparent",
                        border: isActive
                          ? "1px solid #fdba74"
                          : "1px solid transparent",
                        fontWeight: isActive ? 600 : 500,
                        textDecoration: "none",
                      }}
                    >
                      <NavIcon name={item.icon} className="h-[18px] w-[18px]" />
                      {!compact && <span>{item.label}</span>}
                    </Link>
                  );
                })}
            </div>
          );
        })}
      </nav>
    );
  }

  return (
    <>
      {/* Thanh header gọn trên mobile (< lg) */}
      <div
        className="flex items-center justify-between p-3 lg:hidden"
        style={{
          backgroundColor: "var(--color-bg)",
          borderBottom: "1px solid var(--color-border)",
        }}
      >
        <Link
          href={isShipperOnly ? "/giao-hang" : "/don-hang"}
          prefetch={false}
          className="flex items-center gap-2.5"
        >
          <img
            src="/logo.jpg"
            alt="Logo Những Cô Gái"
            className="h-9 w-9 rounded-full object-cover"
            style={{ border: "1px solid var(--color-border)" }}
          />
          <div>
            <p
              className="font-script text-[22px] leading-none"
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
              Vận hành Nội bộ
            </p>
          </div>
        </Link>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-label={mobileOpen ? "Đóng menu" : "Mở menu"}
          className="ncg-touch-target flex items-center gap-1.5 rounded px-3 py-2 text-sm font-medium"
          style={{
            color: "var(--color-text)",
            border: "1px solid var(--color-border)",
            backgroundColor: "var(--color-bg)",
            borderRadius: "var(--radius-control)",
            cursor: "pointer",
          }}
        >
          <NavIcon name={mobileOpen ? "close" : "menu"} />
          <span>{mobileOpen ? "Đóng" : "Menu"}</span>
        </button>
      </div>

      {/* Menu xổ gọn trên mobile khi bấm Menu */}
      {mobileOpen && (
        <div
          className="flex flex-col gap-3 p-4 lg:hidden"
          style={{
            backgroundColor: "var(--color-bg)",
            borderBottom: "1px solid var(--color-border)",
          }}
        >
          {renderNav(false)}

          <div
            className="flex flex-col gap-3 pt-3"
            style={{ borderTop: "1px solid var(--color-border)" }}
          >
            {renderUserCard()}
            <Button
              variant="secondary"
              loading={loggingOut}
              loadingText="Đang thoát..."
              onClick={onLogout}
            >
              Đăng xuất
            </Button>
          </div>
        </div>
      )}

      {/* Sidebar cố định trên desktop (≥ lg) */}
      <aside
        className={`hidden lg:flex lg:min-h-screen lg:shrink-0 lg:flex-col lg:justify-between transition-all duration-150 ${
          collapsed ? "lg:w-[72px]" : "lg:w-64"
        }`}
        style={{
          backgroundColor: "var(--color-bg)",
          borderRight: "1px solid var(--color-border)",
        }}
      >
        <div
          className={`flex flex-col ${collapsed ? "items-center px-2 py-4" : "p-4"}`}
          style={{ gap: "var(--space-md)" }}
        >
          <div
            className={`flex items-center justify-between pb-3 ${
              collapsed ? "w-full flex-col gap-2" : "gap-2"
            }`}
            style={{ borderBottom: "1px solid var(--color-border)" }}
          >
            {!collapsed && (
              <Link
                href={isShipperOnly ? "/giao-hang" : "/don-hang"}
                prefetch={false}
                className="flex min-w-0 items-center"
                style={{ gap: "var(--space-md)" }}
              >
                <img
                  src="/logo.jpg"
                  alt="Logo Những Cô Gái"
                  className="h-10 w-10 shrink-0 rounded-full object-cover"
                  style={{ border: "1px solid var(--color-border)" }}
                />
                <div className="min-w-0">
                  <p
                    className="font-script text-[24px] leading-none truncate"
                    style={{ color: "var(--color-primary)" }}
                  >
                    Những Cô Gái
                  </p>
                  <p
                    className="truncate"
                    style={{
                      color: "var(--color-text-muted)",
                      fontSize: "var(--text-caption)",
                    }}
                  >
                    Vận hành Nội bộ
                  </p>
                </div>
              </Link>
            )}

            {collapsed && (
              <Link
                href={isShipperOnly ? "/giao-hang" : "/don-hang"}
                prefetch={false}
                title="Những Cô Gái"
              >
                <img
                  src="/logo.jpg"
                  alt="Logo Những Cô Gái"
                  className="h-9 w-9 rounded-full object-cover"
                  style={{ border: "1px solid var(--color-border)" }}
                />
              </Link>
            )}

            <button
              type="button"
              onClick={toggleCollapsed}
              aria-label={collapsed ? "Mở rộng menu" : "Thu gọn menu"}
              title={collapsed ? "Mở rộng menu" : "Thu gọn menu"}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded"
              style={{
                color: "var(--color-text-muted)",
                backgroundColor: "transparent",
                border: "1px solid var(--color-border)",
                borderRadius: "var(--radius-control)",
                cursor: "pointer",
              }}
            >
              <NavIcon name={collapsed ? "expandRight" : "collapseLeft"} />
            </button>
          </div>

          {renderNav(collapsed)}
        </div>

        <div
          className={`flex flex-col p-3 ${
            collapsed ? "items-center gap-2" : "gap-3 p-4"
          }`}
          style={{ borderTop: "1px solid var(--color-border)" }}
        >
          {!collapsed && renderUserCard()}

          {collapsed ? (
            <button
              type="button"
              onClick={onLogout}
              disabled={loggingOut}
              title="Đăng xuất"
              aria-label="Đăng xuất"
              className="ncg-touch-target flex h-9 w-9 items-center justify-center rounded"
              style={{
                color: "var(--color-text)",
                backgroundColor: "#faf7f2",
                border: "1px solid var(--color-border)",
                borderRadius: "var(--radius-control)",
                cursor: loggingOut ? "not-allowed" : "pointer",
              }}
            >
              <NavIcon name="logout" />
            </button>
          ) : (
            <Button
              variant="secondary"
              loading={loggingOut}
              loadingText="Đang thoát..."
              onClick={onLogout}
            >
              Đăng xuất
            </Button>
          )}
        </div>
      </aside>
    </>
  );
}
