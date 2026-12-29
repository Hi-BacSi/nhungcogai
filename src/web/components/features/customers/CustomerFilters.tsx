"use client";

import { useState } from "react";

import type { AuthBranchSummary } from "@/api/auth";
import type { AssignableCareOwner } from "@/api/customers";
import type { CustomerTagItem } from "@/api/customer-tags";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import {
  CARE_STATUS_OPTIONS,
  INACTIVE_DAYS_OPTIONS,
  SOURCE_CHANNEL_OPTIONS,
} from "@/components/features/customers/customer-utils";
import type { CustomerFilterState } from "@/hooks/use-customers";
import type { UiActionError } from "@/lib/api-error";

export interface CustomerFiltersProps {
  params: CustomerFilterState;
  setParams: (updater: (prev: CustomerFilterState) => CustomerFilterState) => void;
  branches: AuthBranchSummary[];
  careOwners?: AssignableCareOwner[];
  careOwnersError?: UiActionError | null;
  onRetryCareOwners?: () => void;
  tags?: CustomerTagItem[];
  tagsError?: UiActionError | null;
  onRetryTags?: () => void;
  showBranchSelect: boolean;
  showCareOwnerSelect?: boolean;
  loading: boolean;
}

export function CustomerFilters({
  params,
  setParams,
  branches,
  careOwners = [],
  careOwnersError = null,
  onRetryCareOwners,
  tags = [],
  tagsError = null,
  onRetryTags,
  showBranchSelect,
  showCareOwnerSelect = false,
  loading,
}: CustomerFiltersProps) {
  const [draftQ, setDraftQ] = useState(params.q);

  function applyFilter(patch: Partial<CustomerFilterState>) {
    setParams((prev) => ({ ...prev, ...patch, page: 1 }));
  }

  function resetFilters() {
    setDraftQ("");
    setParams((prev) => ({
      ...prev,
      branch_id: "",
      care_owner_user_id: "",
      source_channel: "",
      tag: "",
      care_status: "",
      inactive_days: "",
      q: "",
      page: 1,
    }));
  }

  return (
    <section
      aria-label="Bộ lọc khách hàng"
      className="ncg-card flex flex-col"
      style={{ padding: "var(--space-lg)", gap: "var(--space-md)" }}
    >
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          applyFilter({ q: draftQ.trim() });
        }}
      >
        <div className="min-w-[220px] flex-1">
          <Input
            id="customer-filter-q"
            label="Tìm theo tên hoặc SĐT"
            placeholder="Nhập tên hoặc SĐT (≥ 3 ký tự)..."
            value={draftQ}
            onChange={(e) => setDraftQ(e.target.value)}
          />
        </div>
        <Button type="submit" variant="primary" loading={loading} loadingText="Đang lọc...">
          Tìm kiếm
        </Button>
        <Button type="button" variant="secondary" onClick={resetFilters}>
          Xóa bộ lọc
        </Button>
      </form>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {showBranchSelect && (
          <Select
            id="customer-filter-branch"
            label="Chi nhánh"
            value={params.branch_id}
            onChange={(e) => applyFilter({ branch_id: e.target.value })}
          >
            <option value="">Tất cả chi nhánh</option>
            {branches.map((b) => (
              <option key={String(b.id)} value={String(b.id)}>
                {b.name}
              </option>
            ))}
          </Select>
        )}
        {showCareOwnerSelect && (
          <div className="flex flex-col" style={{ gap: "var(--space-xs)" }}>
            <Select
              id="customer-filter-care-owner"
              label="Người phụ trách"
              value={params.care_owner_user_id}
              onChange={(e) => applyFilter({ care_owner_user_id: e.target.value })}
            >
              <option value="">Tất cả người phụ trách</option>
              {careOwners.map((owner) => (
                <option key={String(owner.id)} value={String(owner.id)}>
                  {owner.full_name}
                </option>
              ))}
            </Select>
            {careOwnersError && (
              <div
                role="alert"
                className="flex items-center justify-between gap-2"
                style={{ color: "var(--color-error)", fontSize: "var(--text-caption)" }}
              >
                <span>{careOwnersError.message}</span>
                {onRetryCareOwners && (
                  <button
                    type="button"
                    onClick={onRetryCareOwners}
                    className="underline font-medium"
                    style={{ color: "var(--color-primary)", background: "none", border: "none" }}
                  >
                    Tải lại
                  </button>
                )}
              </div>
            )}
          </div>
        )}
        <Select
          id="customer-filter-source"
          label="Nguồn khách"
          value={params.source_channel}
          onChange={(e) => applyFilter({ source_channel: e.target.value })}
        >
          <option value="">Tất cả nguồn</option>
          {SOURCE_CHANNEL_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </Select>
        <Select
          id="customer-filter-tag"
          label="Nhãn khách"
          value={params.tag}
          onChange={(e) => applyFilter({ tag: e.target.value })}
        >
          <option value="">Tất cả nhãn</option>
          {tags.map((tag) => (
            <option key={tag.id} value={tag.name}>
              {tag.is_active ? tag.name : `${tag.name} (Ngưng dùng)`}
            </option>
          ))}
        </Select>
        {tagsError && (
          <div role="alert" className="flex items-center justify-between gap-2"
            style={{ color: "var(--color-error)", fontSize: "var(--text-caption)" }}>
            <span>{tagsError.message}</span>
            {onRetryTags && (
              <button type="button" onClick={onRetryTags} className="underline font-medium"
                style={{ color: "var(--color-primary)", background: "none", border: "none" }}>
                Tải lại
              </button>
            )}
          </div>
        )}
        <Select
          id="customer-filter-care"
          label="Trạng thái chăm sóc"
          value={params.care_status}
          onChange={(e) => applyFilter({ care_status: e.target.value })}
        >
          {CARE_STATUS_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </Select>
        <Select
          id="customer-filter-inactive"
          label="Lâu chưa mua"
          value={params.inactive_days}
          onChange={(e) => applyFilter({ inactive_days: e.target.value })}
        >
          {INACTIVE_DAYS_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </Select>
      </div>
    </section>
  );
}

export default CustomerFilters;
