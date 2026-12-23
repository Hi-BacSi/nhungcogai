"use client";

import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import type { MeResponse } from "@/api/auth";
import { DesktopSidebar } from "@/components/layout/DesktopSidebar";
import { MobileNavDrawer } from "@/components/layout/MobileNavDrawer";
import {
  DEFAULT_GROUP_STATE,
  STORAGE_COLLAPSED_KEY,
  STORAGE_GROUPS_KEY,
  filterVisibleGroups,
  isSidebarItemActive,
  type SidebarGroupId,
} from "@/components/layout/sidebar-nav";

export interface AdminSidebarProps {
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
    useState<Record<SidebarGroupId, boolean>>(DEFAULT_GROUP_STATE);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isPosQuery, setIsPosQuery] = useState(false);

  useEffect(() => {
    try {
      setCollapsed(window.localStorage.getItem(STORAGE_COLLAPSED_KEY) === "1");
      const rawGroups = window.localStorage.getItem(STORAGE_GROUPS_KEY);
      if (rawGroups) {
        const parsed = JSON.parse(rawGroups) as Partial<Record<SidebarGroupId, boolean>>;
        setOpenGroups({
          sales: parsed.sales ?? true,
          inventory: parsed.inventory ?? true,
          finance: parsed.finance ?? true,
          system: parsed.system ?? true,
        });
      }
    } catch {
      // Bỏ qua nếu localStorage không khả dụng
    }
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setIsPosQuery(pathname === "/don-hang/tao" && params.get("mode") === "pos");
    setMobileOpen(false);
  }, [pathname]);

  const userRoleCodes = useMemo(
    () => new Set<string>(me.roles.map((r) => r.role_code)),
    [me.roles],
  );

  const isShipperOnly = userRoleCodes.size === 1 && userRoleCodes.has("SHIPPER");

  const visibleGroups = useMemo(
    () => filterVisibleGroups(userRoleCodes),
    [userRoleCodes],
  );

  // Tự mở nhóm đang chứa trang hiện tại khi đổi đường dẫn
  useEffect(() => {
    for (const group of visibleGroups) {
      const hasActive = group.items.some((item) =>
        isSidebarItemActive(item, pathname, isPosQuery),
      );
      if (hasActive) {
        setOpenGroups((prev) => {
          if (prev[group.id]) return prev;
          const next = { ...prev, [group.id]: true };
          try {
            window.localStorage.setItem(STORAGE_GROUPS_KEY, JSON.stringify(next));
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

  function toggleGroup(groupId: SidebarGroupId) {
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

  return (
    <>
      <MobileNavDrawer
        me={me}
        visibleGroups={visibleGroups}
        openGroups={openGroups}
        pathname={pathname}
        isPosQuery={isPosQuery}
        mobileOpen={mobileOpen}
        isShipperOnly={isShipperOnly}
        loggingOut={loggingOut}
        onToggleMobile={() => setMobileOpen((prev) => !prev)}
        onCloseMobile={() => setMobileOpen(false)}
        onToggleGroup={toggleGroup}
        onLogout={onLogout}
      />
      <DesktopSidebar
        me={me}
        visibleGroups={visibleGroups}
        openGroups={openGroups}
        pathname={pathname}
        isPosQuery={isPosQuery}
        collapsed={collapsed}
        isShipperOnly={isShipperOnly}
        loggingOut={loggingOut}
        onToggleCollapsed={toggleCollapsed}
        onToggleGroup={toggleGroup}
        onLogout={onLogout}
      />
    </>
  );
}

export default AdminSidebar;
