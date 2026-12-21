"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

interface ExpenseTab {
  id: string;
  label: string;
  href: string;
  roles: string[];
}

const EXPENSE_TABS: ExpenseTab[] = [
  {
    id: "SCR-13",
    label: "Vận hành chi nhánh",
    href: "/chi-phi",
    roles: ["ADMIN", "BRANCH_OPS", "ACCOUNTANT"],
  },
  {
    id: "SCR-14",
    label: "Marketing",
    href: "/chi-phi-marketing",
    roles: ["ADMIN", "ACCOUNTANT"],
  },
];

interface ExpenseTabsProps {
  roles: string[];
}

/**
 * Thanh tab ngang gộp nhẹ 2 màn hình Chi phí (`SCR-13` & `SCR-14`).
 * Tự ẩn khi người dùng chỉ có quyền 1 trong 2 màn hình (ví dụ BRANCH_OPS).
 */
export function ExpenseTabs({ roles }: ExpenseTabsProps) {
  const pathname = usePathname();
  const roleSet = new Set(roles);
  const visibleTabs = EXPENSE_TABS.filter((tab) =>
    tab.roles.some((code) => roleSet.has(code)),
  );

  if (visibleTabs.length < 2) {
    return null;
  }

  return (
    <div
      role="tablist"
      aria-label="Phân loại chi phí"
      className="flex flex-wrap items-center"
      style={{
        gap: "var(--space-md)",
        borderBottom: "1px solid var(--color-border)",
        paddingBottom: "var(--space-md)",
      }}
    >
      {visibleTabs.map((tab) => {
        const isActive =
          pathname === tab.href || pathname.startsWith(`${tab.href}/`);
        return (
          <Link
            key={tab.id}
            href={tab.href}
            prefetch={false}
            role="tab"
            aria-selected={isActive}
            className="ncg-touch-target inline-flex items-center px-4 py-2 text-sm"
            style={{
              borderRadius: "var(--radius-control)",
              color: isActive ? "var(--color-primary)" : "var(--color-text-muted)",
              backgroundColor: isActive ? "#faf7f2" : "transparent",
              border: isActive
                ? "1px solid #fdba74"
                : "1px solid var(--color-border)",
              fontWeight: isActive ? 600 : 500,
              textDecoration: "none",
            }}
          >
            {tab.label}
          </Link>
        );
      })}
    </div>
  );
}
