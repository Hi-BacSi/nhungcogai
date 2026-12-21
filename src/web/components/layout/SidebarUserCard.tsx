"use client";

import type { MeResponse } from "@/api/auth";

export interface SidebarUserCardProps {
  me: MeResponse;
}

/** Thẻ thông tin người dùng + chức vụ + phạm vi chi nhánh trong sidebar. */
export function SidebarUserCard({ me }: SidebarUserCardProps) {
  const scopeLabel = me.roles.some((r) => r.scope_type === "GLOBAL")
    ? "Toàn hệ thống (SG / BL)"
    : me.allowed_branches.map((b) => b.name).join(", ") || "Chưa gán chi nhánh";
  const roleLabel = me.roles.map((r) => r.role_name).join(" + ");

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
        style={{ color: "var(--color-text)", fontSize: "var(--text-body)" }}
      >
        {me.user.full_name}
      </p>
      <p
        className="mt-1"
        style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}
      >
        Chức vụ: {roleLabel}
      </p>
      <p style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}>
        Phạm vi: {scopeLabel}
      </p>
    </div>
  );
}

export default SidebarUserCard;
