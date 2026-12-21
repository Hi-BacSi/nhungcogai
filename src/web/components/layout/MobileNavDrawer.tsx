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

export interface MobileNavDrawerProps {
  me: MeResponse;
  visibleGroups: SidebarGroup[];
  openGroups: Record<SidebarGroupId, boolean>;
  pathname: string;
  isPosQuery: boolean;
  mobileOpen: boolean;
  isShipperOnly: boolean;
  loggingOut: boolean;
  onToggleMobile: () => void;
  onCloseMobile: () => void;
  onToggleGroup: (groupId: SidebarGroupId) => void;
  onLogout: () => void;
}

/** Thanh header gọn + menu xổ trên mobile (< lg). */
export function MobileNavDrawer({
  me,
  visibleGroups,
  openGroups,
  pathname,
  isPosQuery,
  mobileOpen,
  isShipperOnly,
  loggingOut,
  onToggleMobile,
  onCloseMobile,
  onToggleGroup,
  onLogout,
}: MobileNavDrawerProps) {
  const homeHref = isShipperOnly ? "/giao-hang" : "/don-hang";

  return (
    <>
      <div
        className="flex items-center justify-between p-3 lg:hidden"
        style={{
          backgroundColor: "var(--color-bg)",
          borderBottom: "1px solid var(--color-border)",
        }}
      >
        <Link href={homeHref} prefetch={false} className="flex items-center gap-2.5">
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
          onClick={onToggleMobile}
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

      {mobileOpen && (
        <div
          className="flex flex-col gap-3 p-4 lg:hidden"
          style={{
            backgroundColor: "var(--color-bg)",
            borderBottom: "1px solid var(--color-border)",
          }}
        >
          <SidebarNavList
            visibleGroups={visibleGroups}
            openGroups={openGroups}
            pathname={pathname}
            isPosQuery={isPosQuery}
            compact={false}
            onToggleGroup={onToggleGroup}
            onItemClick={onCloseMobile}
          />

          <div
            className="flex flex-col gap-3 pt-3"
            style={{ borderTop: "1px solid var(--color-border)" }}
          >
            <SidebarUserCard me={me} />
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
    </>
  );
}

export default MobileNavDrawer;
