"use client";

import type { AuthBranchSummary } from "@/api/auth";
import type { CareReminderDueScope } from "@/api/care-reminders";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { CARE_SCOPE_OPTIONS } from "@/components/features/care-reminders/care-reminder-utils";

export interface CareReminderFiltersProps {
  dueScope: CareReminderDueScope;
  onDueScopeChange: (next: CareReminderDueScope) => void;
  branchId: string;
  onBranchChange: (next: string) => void;
  branches: AuthBranchSummary[];
  showBranchSelect: boolean;
  q: string;
  onQChange: (next: string) => void;
  onSearchSubmit: () => void;
  onReset: () => void;
  loading?: boolean;
  statusFilter?: string;
  onStatusFilterChange?: (next: string) => void;
}

/**
 * Thanh lọc nhanh danh sách nhắc mua lại (chip mốc ngày, tìm khách/mã đơn, chi nhánh).
 */
export function CareReminderFilters({
  dueScope,
  onDueScopeChange,
  branchId,
  onBranchChange,
  branches,
  showBranchSelect,
  q,
  onQChange,
  onSearchSubmit,
  onReset,
  loading = false,
  statusFilter = "",
  onStatusFilterChange,
}: CareReminderFiltersProps) {
  return (
    <section
      className="ncg-card flex flex-col"
      style={{ padding: "var(--space-lg)", gap: "var(--space-md)" }}
      aria-label="Bộ lọc danh sách nhắc mua lại"
    >
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Khoảng nhắc ưu tiên">
        {CARE_SCOPE_OPTIONS.map((opt) => {
          const active = dueScope === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              aria-pressed={active}
              disabled={loading}
              onClick={() => onDueScopeChange(opt.value)}
              className="ncg-touch-target rounded-full font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
              style={{
                paddingInline: "14px",
                paddingBlock: "8px",
                fontSize: "var(--text-body)",
                border: active
                  ? "1px solid var(--color-primary)"
                  : "1px solid var(--color-border)",
                backgroundColor: active ? "var(--color-primary)" : "var(--color-bg)",
                color: active ? "var(--color-bg)" : "var(--color-text)",
              }}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          onSearchSubmit();
        }}
      >
        <div className="min-w-[220px] flex-1">
          <Input
            id="care-reminder-search"
            label="Tìm khách hàng hoặc mã đơn"
            type="search"
            placeholder="Nhập SĐT, tên khách hoặc mã đơn..."
            value={q}
            onChange={(e) => onQChange(e.target.value)}
            maxLength={500}
          />
        </div>

        {showBranchSelect && branches.length > 0 && (
          <div className="min-w-[180px] w-full sm:w-auto">
            <Select
              id="care-reminder-branch"
              label="Chi nhánh"
              value={branchId}
              onChange={(e) => onBranchChange(e.target.value)}
            >
              <option value="">Tất cả chi nhánh</option>
              {branches.map((b) => (
                <option key={String(b.id)} value={String(b.id)}>
                  {b.name}
                </option>
              ))}
            </Select>
          </div>
        )}

        {onStatusFilterChange && (
          <div className="min-w-[180px] w-full sm:w-auto">
            <Select
              id="care-reminder-status"
              label="Trạng thái nhắc việc"
              value={statusFilter}
              onChange={(e) => onStatusFilterChange(e.target.value)}
            >
              <option value="">Chờ gọi (mặc định)</option>
              <option value="COMPLETED">Đã hoàn thành</option>
              <option value="SUPERSEDED">Đã thay thế bởi đơn mới</option>
              <option value="CANCELLED">Đã hủy</option>
            </Select>
          </div>
        )}

        <div className="flex items-center gap-2">
          <Button type="submit" variant="primary" loading={loading} loadingText="Đang lọc...">
            Tìm kiếm
          </Button>
          <Button type="button" variant="secondary" onClick={onReset} disabled={loading}>
            Xóa lọc
          </Button>
        </div>
      </form>
    </section>
  );
}

export default CareReminderFilters;
