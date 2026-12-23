import type { ReactNode } from "react";

export type NavIconName =
  | "orders"
  | "pos"
  | "delivery"
  | "inventory"
  | "batch"
  | "loss"
  | "products"
  | "report"
  | "cashbook"
  | "expenses"
  | "care"
  | "customers"
  | "users"
  | "chevronDown"
  | "chevronRight"
  | "collapseLeft"
  | "expandRight"
  | "menu"
  | "close"
  | "logout";

interface NavIconProps {
  name: NavIconName;
  className?: string;
}

function iconPath(name: NavIconName): ReactNode {
  switch (name) {
    case "orders":
      return (
        <>
          <rect x="5" y="3" width="14" height="18" rx="2" />
          <path d="M9 8h6M9 12h6M9 16h4" />
        </>
      );
    case "pos":
      return (
        <>
          <path d="M4 7h16l-1 13H5L4 7Z" />
          <path d="M9 7V5a3 3 0 0 1 6 0v2" />
        </>
      );
    case "delivery":
      return (
        <>
          <path d="M3 6h11v10H3z" />
          <path d="M14 9h4l3 3v4h-7V9Z" />
          <circle cx="7" cy="18" r="2" />
          <circle cx="17" cy="18" r="2" />
        </>
      );
    case "inventory":
      return (
        <>
          <rect x="4" y="4" width="16" height="16" rx="2" />
          <path d="M4 10h16M10 4v6M10 14v6" />
        </>
      );
    case "batch":
      return (
        <>
          <path d="M8 3h8l1 6H7l1-6Z" />
          <path d="M6 9h12l-1 12H7L6 9Z" />
          <path d="M9 14h6" />
        </>
      );
    case "loss":
      return (
        <>
          <path d="M12 4v14" />
          <path d="M8 14l4 4 4-4" />
          <path d="M5 20h14" />
        </>
      );
    case "products":
      return (
        <>
          <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3Z" />
          <path d="M12 12l8-4.5M12 12L4 7.5M12 12v9" />
        </>
      );
    case "report":
      return (
        <>
          <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
        </>
      );
    case "cashbook":
      return (
        <>
          <rect x="3" y="6" width="18" height="12" rx="2" />
          <circle cx="12" cy="12" r="2.5" />
          <path d="M7 10v4M17 10v4" />
        </>
      );
    case "expenses":
      return (
        <>
          <path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z" />
          <path d="M9 8h6M9 12h6M9 16h4" />
        </>
      );
    case "care":
      return (
        <>
          <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z" />
        </>
      );
    case "customers":
      return (
        <>
          <circle cx="9" cy="8" r="3.5" />
          <path d="M3 20a6 6 0 0 1 12 0" />
          <path d="M16 11a2.5 2.5 0 1 0 0-5" />
          <path d="M21 20a5 5 0 0 0-3-4.5" />
        </>
      );
    case "users":
      return (
        <>
          <circle cx="10" cy="8" r="3.5" />
          <path d="M3 20a7 7 0 0 1 14 0" />
          <path d="M17 11h4M19 9v4" />
        </>
      );
    case "chevronDown":
      return <path d="M6 9l6 6 6-6" />;
    case "chevronRight":
      return <path d="M9 6l6 6-6 6" />;
    case "collapseLeft":
      return <path d="M15 6l-6 6 6 6" />;
    case "expandRight":
      return <path d="M9 6l6 6-6 6" />;
    case "menu":
      return <path d="M4 7h16M4 12h16M4 17h16" />;
    case "close":
      return <path d="M6 6l12 12M18 6L6 18" />;
    case "logout":
      return (
        <>
          <path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4" />
          <path d="M15 16l4-4-4-4M19 12H9" />
        </>
      );
  }
}

export function NavIcon({ name, className }: NavIconProps) {
  return (
    <svg
      width={18}
      height={18}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      style={{ flexShrink: 0 }}
    >
      {iconPath(name)}
    </svg>
  );
}
