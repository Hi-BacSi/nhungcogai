"use client";

import type { FormEvent } from "react";

import type { MeResponse } from "@/api/auth";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import type { DeliveryTab } from "@/hooks/use-deliveries";

export interface DeliveryFilterBarProps {
  me: MeResponse | null;
  tab: DeliveryTab;
  draftQ: string;
  draftFrom: string;
  draftTo: string;
  draftBranchId: string;
  onTabChange: (tab: DeliveryTab) => void;
  onDraftQChange: (value: string) => void;
  onDraftFromChange: (value: string) => void;
  onDraftToChange: (value: string) => void;
  onDraftBranchIdChange: (value: string) => void;
  onApply: () => void;
  onReset: () => void;
  onReload: () => void;
  loading?: boolean;
}

const TABS: Array<{ value: DeliveryTab; label: string }> = [
  { value: "active", label: "Chờ giao / Đang giao" },
  { value: "completed_today", label: "Đã hoàn tất hôm nay" },
  { value: "failed", label: "Giao thất bại" },
];

/**
 * Thanh lọc đầu trang `SCR-08` (`/giao-hang`): 3 tab trạng thái, khoảng ngày,
 * tìm kiếm mã đơn/SĐT, lọc chi nhánh (nếu có nhiều chi nhánh) và nút Tải lại.
 */
export function DeliveryFilterBar({
  me,
  tab,
  draftQ,
  draftFrom,
  draftTo,
  draftBranchId,
  onTabChange,
  onDraftQChange,
  onDraftFromChange,
  onDraftToChange,
  onDraftBranchIdChange,
  onApply,
  onReset,
  onReload,
  loading = false,
}: DeliveryFilterBarProps) {
  const branches = me?.allowed_branches ?? [];
  const canPickBranch = branches.length > 1;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onApply();
  }

  return (
    <section
      className="ncg-card flex flex-col"
      style={{ padding: "var(--space-xl)", gap: "var(--space-lg)" }}
    >
      <div
        className="flex flex-wrap items-center"
        style={{ gap: "var(--space-sm)" }}
        role="tablist"
        aria-label="Lọc nhóm đơn giao"
      >
        {TABS.map((item) => {
          const active = tab === item.value;
          return (
            <button
              key={item.value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onTabChange(item.value)}
              className="ncg-touch-target rounded-full px-4 text-sm font-medium"
              style={{
                border: active
                  ? "1px solid var(--color-primary)"
                  : "1px solid var(--color-border)",
                backgroundColor: active ? "var(--color-primary)" : "var(--color-bg)",
                color: active ? "var(--color-bg)" : "var(--color-text)",
              }}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 items-end gap-3 md:grid-cols-12"
      >
        <div className="md:col-span-4">
          <Input
            id="delivery-filter-q"
            label="Tìm mã đơn hoặc SĐT"
            placeholder="Ví dụ: ORD-SG hoặc 0903"
            value={draftQ}
            onChange={(e) => onDraftQChange(e.target.value)}
          />
        </div>

        {tab !== "completed_today" && (
          <>
            <div className="md:col-span-2">
              <Input
                id="delivery-filter-from"
                label="Từ ngày"
                type="date"
                value={draftFrom}
                onChange={(e) => onDraftFromChange(e.target.value)}
              />
            </div>
            <div className="md:col-span-2">
              <Input
                id="delivery-filter-to"
                label="Đến ngày"
                type="date"
                value={draftTo}
                onChange={(e) => onDraftToChange(e.target.value)}
              />
            </div>
          </>
        )}

        {canPickBranch && (
          <div className="flex flex-col md:col-span-2" style={{ gap: "var(--space-sm)" }}>
            <label htmlFor="delivery-filter-branch" className="font-medium">
              Chi nhánh
            </label>
            <select
              id="delivery-filter-branch"
              value={draftBranchId}
              onChange={(e) => onDraftBranchIdChange(e.target.value)}
              className="ncg-touch-target w-full px-3"
              style={{
                borderRadius: "var(--radius-control)",
                border: "1px solid var(--color-border)",
                backgroundColor: "var(--color-bg)",
                fontSize: "16px",
              }}
            >
              <option value="">Tất cả chi nhánh</option>
              {branches.map((b) => (
                <option key={String(b.id)} value={String(b.id)}>
                  {b.name} ({b.code})
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="flex flex-wrap gap-2 md:col-span-2 md:justify-end">
          <Button type="submit" variant="primary">
            Lọc
          </Button>
          <Button type="button" variant="secondary" onClick={onReset}>
            Đặt lại
          </Button>
          <Button
            type="button"
            variant="secondary"
            loading={loading}
            loadingText="Đang tải..."
            onClick={onReload}
          >
            Tải lại
          </Button>
        </div>
      </form>
    </section>
  );
}

export default DeliveryFilterBar;
