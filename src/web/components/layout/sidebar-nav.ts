import type { NavIconName } from "@/components/ui/NavIcons";

export interface SidebarItem {
  id: string;
  label: string;
  href: string;
  icon: NavIconName;
  roles: string[];
  requireAllRoles?: string[];
  activePaths?: string[];
  matchPosQuery?: boolean;
}

export type SidebarGroupId = "sales" | "inventory" | "finance" | "system";

export interface SidebarGroup {
  id: SidebarGroupId;
  label: string;
  items: SidebarItem[];
}

export const STORAGE_COLLAPSED_KEY = "ncg_sidebar_collapsed";
export const STORAGE_GROUPS_KEY = "ncg_sidebar_groups";

export const DEFAULT_GROUP_STATE: Record<SidebarGroupId, boolean> = {
  sales: true,
  inventory: true,
  finance: true,
  system: true,
};

export const SIDEBAR_GROUPS: SidebarGroup[] = [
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
      {
        id: "SCR-16",
        label: "Khách hàng",
        href: "/khach-hang",
        icon: "customers",
        roles: ["ADMIN", "SALE_CSKH"],
      },
      {
        id: "SCR-15",
        label: "Chăm sóc khách hàng",
        href: "/cham-soc-khach-hang",
        icon: "care",
        roles: ["ADMIN", "SALE_CSKH"],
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
        id: "SCR-19",
        label: "Kho nguyên liệu",
        href: "/kho-nguyen-lieu",
        icon: "inventory",
        roles: ["ADMIN", "BRANCH_OPS", "ACCOUNTANT"],
      },
      {
        id: "SCR-20",
        label: "Định mức công thức",
        href: "/dinh-muc-cong-thuc",
        icon: "products",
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
  {
    id: "system",
    label: "Hệ thống",
    items: [
      {
        id: "SCR-18",
        label: "Tài khoản nhân sự",
        href: "/tai-khoan",
        icon: "users",
        roles: ["ADMIN"],
      },
    ],
  },
];

export function isSidebarItemActive(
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

export function filterVisibleGroups(userRoleCodes: Set<string>): SidebarGroup[] {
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
}
