"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import type {
  CreateCustomerPayload,
  CustomerDirectoryItem,
  UpdateCustomerPayload,
} from "@/api/customers";
import { CustomerFilters } from "@/components/features/customers/CustomerFilters";
import { CustomerFormModal } from "@/components/features/customers/CustomerFormModal";
import { CustomerImportModal } from "@/components/features/customers/CustomerImportModal";
import { CustomerTable } from "@/components/features/customers/CustomerTable";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Pagination } from "@/components/ui/Pagination";
import { StateView } from "@/components/ui/StateView";
import { useCustomers } from "@/hooks/use-customers";
import type { MappedApiError } from "@/lib/api-error";

export default function CustomersPage() {
  const router = useRouter();
  const {
    me,
    meLoaded,
    meError,
    reloadMe,
    isAdmin,
    canView,
    branches,
    careOwners,
    careOwnersError,
    reloadCareOwners,
    params,
    setParams,
    items,
    meta,
    loading,
    refreshing,
    error,
    reload,
    submitting,
    saveCustomer,
  } = useCustomers();

  const [modalOpen, setModalOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [editing, setEditing] = useState<CustomerDirectoryItem | null>(null);
  const [apiError, setApiError] = useState<MappedApiError | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const hasFilter =
    params.q.trim().length > 0 ||
    params.branch_id !== "" ||
    params.care_owner_user_id !== "" ||
    params.source_channel !== "" ||
    params.tag !== "" ||
    params.care_status !== "" ||
    params.inactive_days !== "";

  function openCreate() {
    setEditing(null);
    setApiError(null);
    setModalOpen(true);
  }

  function openEdit(customer: CustomerDirectoryItem) {
    setEditing(customer);
    setApiError(null);
    setModalOpen(true);
  }

  async function handleSave(payload: CreateCustomerPayload | UpdateCustomerPayload) {
    setApiError(null);
    const res = await saveCustomer(editing ? editing.id : null, payload);
    if (!res.ok) {
      setApiError(res.error);
      return false;
    }
    setNotice(editing ? "Đã cập nhật hồ sơ khách hàng." : "Đã tạo hồ sơ khách hàng mới.");
    return true;
  }

  return (
    <div className="flex flex-col" style={{ gap: "var(--space-xl)" }}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1
            className="font-semibold"
            style={{ color: "var(--color-text)", fontSize: "var(--text-heading-page)" }}
          >
            Quản lý khách hàng
          </h1>
          <p style={{ color: "var(--color-text-muted)", fontSize: "var(--text-body)" }}>
            Danh sách hồ sơ khách, nguồn khách, nhãn phân nhóm, ghi chú và chỉ số mua hàng
            {refreshing ? " · Đang cập nhật..." : ""}
          </p>
        </div>
        {canView && (
          <div className="flex flex-wrap items-center gap-2">
            {isAdmin && (
              <Button variant="secondary" onClick={() => router.push("/don-hang/lich-su/tao")}>
                + Nhập đơn lịch sử
              </Button>
            )}
            <Button variant="secondary" onClick={() => setImportOpen(true)}>
              Nhập từ CSV/Excel
            </Button>
            <Button variant="primary" onClick={openCreate}>
              + Thêm khách hàng
            </Button>
          </div>
        )}
      </div>

      {meError && (
        <Alert variant="error" code={meError.code} message={meError.message} onRetry={reloadMe} />
      )}

      {!meError && !meLoaded && (
        <p role="status" style={{ color: "var(--color-text-muted)" }}>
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
          {notice && <Alert variant="success" message={notice} />}

          <CustomerFilters
            params={params}
            setParams={setParams}
            branches={branches}
            careOwners={careOwners}
            careOwnersError={careOwnersError}
            onRetryCareOwners={reloadCareOwners}
            showBranchSelect={isAdmin}
            showCareOwnerSelect={isAdmin}
            loading={loading || refreshing}
          />

          <StateView
            isLoading={loading}
            error={error}
            isEmpty={items.length === 0}
            onRetry={reload}
            emptyTitle={
              hasFilter ? "Không tìm thấy khách hàng phù hợp bộ lọc" : "Chưa có khách hàng nào"
            }
            emptyDescription={
              hasFilter
                ? "Bạn có thể xóa từ khóa tìm kiếm hoặc đổi lại bộ lọc để xem các khách khác."
                : "Bấm '+ Thêm khách hàng' để tạo hồ sơ khách hàng đầu tiên."
            }
            emptyActionLabel={hasFilter ? "Xóa bộ lọc" : "+ Thêm khách hàng"}
            onEmptyAction={
              hasFilter
                ? () =>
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
                    }))
                : openCreate
            }
          >
            <div className="flex flex-col" style={{ gap: "var(--space-lg)" }}>
              <CustomerTable
                items={items}
                onEdit={openEdit}
                canEditCustomer={(item) =>
                  isAdmin || String(item.care_owner_user_id) === String(me?.user.id)
                }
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

      <CustomerFormModal
        open={modalOpen}
        editing={editing}
        isAdmin={isAdmin}
        branches={branches}
        careOwners={careOwners}
        careOwnersError={careOwnersError}
        onRetryCareOwners={reloadCareOwners}
        submitting={submitting}
        apiError={apiError}
        onSubmit={handleSave}
        onClose={() => setModalOpen(false)}
      />

      <CustomerImportModal
        open={importOpen}
        isAdmin={isAdmin}
        onClose={() => setImportOpen(false)}
        onCommitted={() => {
          setNotice("Đã lưu danh sách khách hàng nhập khẩu.");
          reload();
        }}
      />
    </div>
  );
}
