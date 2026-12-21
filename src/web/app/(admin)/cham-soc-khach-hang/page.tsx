"use client";

import Link from "next/link";
import { useState } from "react";

import type { CareReminderItem } from "@/api/care-reminders";
import { CareReminderDetailModal } from "@/components/features/care-reminders/CareReminderDetailModal";
import { CareReminderFilters } from "@/components/features/care-reminders/CareReminderFilters";
import { CareReminderTable } from "@/components/features/care-reminders/CareReminderTable";
import { Alert } from "@/components/ui/Alert";
import { Pagination } from "@/components/ui/Pagination";
import { StateView } from "@/components/ui/StateView";
import { useCareReminders } from "@/hooks/use-care-reminders";

/**
 * SCR-15: Nhắc gọi khách hàng mua lại (`/cham-soc-khach-hang`, UC-25, v1.2).
 */
export default function CareRemindersPage() {
  const {
    meLoaded,
    meError,
    reloadMe,
    isAdmin,
    canView,
    branches,
    params,
    setParams,
    items,
    meta,
    loading,
    refreshing,
    error,
    reload,
  } = useCareReminders();

  const [draftQ, setDraftQ] = useState(params.q);
  const [selectedId, setSelectedId] = useState<number | string | null>(null);

  function handleResetFilters() {
    setDraftQ("");
    setParams((prev) => ({
      ...prev,
      due_scope: "today",
      branch_id: "",
      status: "",
      q: "",
      page: 1,
    }));
  }

  function handleSearchSubmit() {
    setParams((prev) => ({ ...prev, q: draftQ.trim(), page: 1 }));
  }

  const hasActiveFilter =
    params.q.trim().length > 0 ||
    params.branch_id !== "" ||
    params.status !== "" ||
    params.due_scope !== "today";

  const emptyTitle =
    params.q.trim().length > 0 || params.branch_id !== "" || params.status !== ""
      ? "Không tìm thấy nhắc mua lại phù hợp bộ lọc"
      : params.due_scope === "today"
        ? "Hôm nay không có khách cần nhắc mua lại"
        : "Chưa có lịch nhắc mua lại nào trong mục này";

  const emptyDescription =
    params.q.trim().length > 0 || params.branch_id !== "" || params.status !== ""
      ? "Bạn có thể xóa từ khóa tìm kiếm hoặc đổi lại bộ lọc để xem các nhắc việc khác."
      : params.due_scope === "today"
        ? "Hiện chưa có khách nào đến hạn gọi hôm nay. Chọn tab 'Tất cả' để xem thêm các nhắc việc khác."
        : "Thử chuyển sang tab khác hoặc kiểm tra lại khi khách vừa hoàn tất đơn mới.";

  return (
    <div className="flex flex-col" style={{ gap: "var(--space-xl)" }}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1
            className="font-semibold"
            style={{ color: "var(--color-text)", fontSize: "var(--text-heading-page)" }}
          >
            Nhắc gọi khách hàng mua lại
          </h1>
          <p style={{ color: "var(--color-text-muted)", fontSize: "var(--text-body)" }}>
            Danh sách khách cần gọi hỏi thăm và chốt đơn mua lại theo mốc số hộp
            {refreshing ? " · Đang cập nhật..." : ""}
          </p>
        </div>
        <Link
          href="/don-hang/tao"
          className="inline-flex items-center justify-center font-medium"
          style={{
            paddingInline: "var(--space-xl)",
            paddingBlock: "var(--space-lg)",
            minHeight: "44px",
            borderRadius: "var(--radius-control)",
            backgroundColor: "var(--color-primary)",
            color: "var(--color-bg)",
          }}
        >
          + Tạo đơn mới
        </Link>
      </div>

      {meError && (
        <Alert
          variant="error"
          code={meError.code}
          message={meError.message}
          onRetry={reloadMe}
        />
      )}

      {!meError && !meLoaded && (
        <p role="status" style={{ color: "var(--color-text-muted)", fontSize: "var(--text-body)" }}>
          Đang kiểm tra quyền truy cập...
        </p>
      )}

      {!meError && meLoaded && !canView && (
        <Alert
          variant="error"
          code="AUTH-002"
          message="Không đủ quyền theo chức vụ và phạm vi chi nhánh."
        />
      )}

      {!meError && meLoaded && canView && (
        <>
          <CareReminderFilters
            dueScope={params.due_scope}
            onDueScopeChange={(next) =>
              setParams((prev) => ({ ...prev, due_scope: next, page: 1 }))
            }
            branchId={params.branch_id}
            onBranchChange={(next) =>
              setParams((prev) => ({ ...prev, branch_id: next, page: 1 }))
            }
            branches={branches}
            showBranchSelect={isAdmin}
            q={draftQ}
            onQChange={setDraftQ}
            onSearchSubmit={handleSearchSubmit}
            onReset={handleResetFilters}
            loading={loading || refreshing}
          />

          <StateView
            isLoading={loading}
            error={error}
            isEmpty={items.length === 0}
            onRetry={reload}
            emptyTitle={emptyTitle}
            emptyDescription={emptyDescription}
            emptyActionLabel={
              hasActiveFilter
                ? "Xóa bộ lọc"
                : params.due_scope === "today"
                  ? "Xem tất cả nhắc việc"
                  : undefined
            }
            onEmptyAction={
              hasActiveFilter
                ? handleResetFilters
                : params.due_scope === "today"
                  ? () => setParams((prev) => ({ ...prev, due_scope: "all", page: 1 }))
                  : undefined
            }
          >
            <div className="flex flex-col" style={{ gap: "var(--space-lg)" }}>
              <CareReminderTable
                items={items}
                onViewHistory={(item: CareReminderItem) => setSelectedId(item.id)}
              />
              <Pagination
                meta={meta}
                disabled={loading || refreshing}
                onPageChange={(nextPage) => setParams((prev) => ({ ...prev, page: nextPage }))}
              />
            </div>
          </StateView>
        </>
      )}

      <CareReminderDetailModal
        reminderId={selectedId}
        onClose={() => setSelectedId(null)}
      />
    </div>
  );
}
