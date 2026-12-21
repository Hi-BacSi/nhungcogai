"use client";

import Link from "next/link";

import { NavIcon } from "@/components/ui/NavIcons";
import {
  isSidebarItemActive,
  type SidebarGroup,
  type SidebarGroupId,
} from "@/components/layout/sidebar-nav";

export interface SidebarNavListProps {
  visibleGroups: SidebarGroup[];
  openGroups: Record<SidebarGroupId, boolean>;
  pathname: string;
  isPosQuery: boolean;
  compact: boolean;
  onToggleGroup: (groupId: SidebarGroupId) => void;
  onItemClick: () => void;
}

/** Danh sách nhóm điều hướng accordion 3 nhóm (desktop thu gọn hoặc mobile xổ). */
export function SidebarNavList({
  visibleGroups,
  openGroups,
  pathname,
  isPosQuery,
  compact,
  onToggleGroup,
  onItemClick,
}: SidebarNavListProps) {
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
                onClick={() => onToggleGroup(group.id)}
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
                const isActive = isSidebarItemActive(item, pathname, isPosQuery);
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    prefetch={false}
                    title={compact ? item.label : undefined}
                    aria-label={compact ? item.label : undefined}
                    aria-current={isActive ? "page" : undefined}
                    onClick={onItemClick}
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

export default SidebarNavList;
