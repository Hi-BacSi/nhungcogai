"use client";

import Link from "next/link";

import type { MeResponse } from "@/api/auth";
import { SidebarNavList } from "@/components/layout/SidebarNavList";
import { SidebarUserCard } from "@/components/layout/SidebarUserCard";
import type {
  SidebarGroup,
  SidebarGroupId,
} from "@/components/layout/sidebar-nav";
import { Button } from "@/components/ui/Button";
import { NavIcon } from "@/components/ui/NavIcons";

export interface DesktopSidebarProps {
  me: MeResponse;
  visibleGroups: SidebarGroup[];
  openGroups: Record<SidebarGroupId, boolean>;
  pathname: string;
  isPosQuery: boolean;
  collapsed: boolean;
  isShipperOnly: boolean;
  loggingOut: boolean;
  onToggleCollapsed: () => void;
  onToggleGroup: (groupId: SidebarGroupId) => void;
  onLogout: () => void;
}

/** Sidebar cố định trên desktop (≥ lg), hỗ trợ thu gọn/mở rộng. */
export function DesktopSidebar({
  me,
  visibleGroups,
  openGroups,
  pathname,
  isPosQuery,
  collapsed,
  isShipperOnly,
  loggingOut,
  onToggleCollapsed,
  onToggleGroup,
  onLogout,
}: DesktopSidebarProps) {
  const homeHref = isShipperOnly ? "/giao-hang" : "/don-hang";

  return (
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
              href={homeHref}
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
            <Link href={homeHref} prefetch={false} title="Những Cô Gái">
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
            onClick={onToggleCollapsed}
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

        <SidebarNavList
          visibleGroups={visibleGroups}
          openGroups={openGroups}
          pathname={pathname}
          isPosQuery={isPosQuery}
          compact={collapsed}
          onToggleGroup={onToggleGroup}
          onItemClick={() => undefined}
        />
      </div>

      <div
        className={`flex flex-col p-3 ${
          collapsed ? "items-center gap-2" : "gap-3 p-4"
        }`}
        style={{ borderTop: "1px solid var(--color-border)" }}
      >
        {!collapsed && <SidebarUserCard me={me} />}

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
  );
}

export default DesktopSidebar;
