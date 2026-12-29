"use client";

import { useParams, useRouter } from "next/navigation";
import { useState } from "react";

import type {
  CreateCustomerPayload,
  CustomerDirectoryItem,
  UpdateCustomerPayload,
} from "@/api/customers";
import { CustomerFormModal } from "@/components/features/customers/CustomerFormModal";
import { CustomerProfileHeader } from "@/components/features/customers/CustomerProfileHeader";
import { CustomerProfileTabs } from "@/components/features/customers/CustomerProfileTabs";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { StateView } from "@/components/ui/StateView";
import { useCustomerDetail } from "@/hooks/use-customer-detail";
import { useCustomerTags } from "@/hooks/use-customer-tags";
import type { MappedApiError } from "@/lib/api-error";

export default function CustomerProfilePage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const customerId = params?.id ?? "";
  const {
    me,
    isAdmin,
    canEdit,
    careOwners,
    careOwnersError,
    reloadCareOwners,
    data,
    loading,
    error,
    submitting,
    reload,
    saveProfile,
    anonymizeProfile,
  } = useCustomerDetail(customerId);
  const { tags: customerTags } = useCustomerTags(Boolean(me) && canEdit);

  const [modalOpen, setModalOpen] = useState(false);
  const [anonymizeOpen, setAnonymizeOpen] = useState(false);
  const [anonymizeError, setAnonymizeError] = useState<MappedApiError | null>(null);
  const [apiError, setApiError] = useState<MappedApiError | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function handleAnonymizeConfirm(reason: string) {
    if (submitting) return;
    setAnonymizeError(null);
    const res = await anonymizeProfile(reason);
    if (!res.ok) {
      setAnonymizeError(res.error);
      return;
    }
    setAnonymizeOpen(false);
    setNotice(
      `Đã ẩn danh khách hàng và đóng ${res.cancelledRemindersCount} lịch nhắc đang mở.`,
    );
  }

  async function handleSave(payload: CreateCustomerPayload | UpdateCustomerPayload) {
    setApiError(null);
    const res = await saveProfile(payload as UpdateCustomerPayload);
    if (!res.ok) {
      setApiError(res.error);
      return false;
    }
    setNotice("Đã cập nhật hồ sơ khách hàng.");
    return true;
  }

  return (
    <div className="flex flex-col" style={{ gap: "var(--space-xl)" }}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-semibold" style={{ fontSize: "var(--text-heading-page)" }}>
            Hồ sơ khách hàng 360°
          </h1>
          <p style={{ color: "var(--color-text-muted)" }}>
            Thông tin hồ sơ, lịch sử đơn hàng, thẻ tích điểm và lịch sử chăm sóc.
          </p>
        </div>
        <Button variant="secondary" onClick={() => router.push("/khach-hang")}>
          ← Về danh sách khách hàng
        </Button>
      </div>

      {notice && <Alert variant="success" message={notice} />}

      <StateView
        isLoading={loading}
        error={error}
        isEmpty={!loading && !error && !data}
        onRetry={reload}
        emptyTitle="Không tìm thấy khách hàng"
        emptyDescription="Khách có thể đã bị xóa hoặc bạn không có quyền xem hồ sơ này."
      >
        {data && (
          <>
            <CustomerProfileHeader
              detail={data}
              canEdit={canEdit && !data.customer.is_anonymized}
              isAdmin={isAdmin}
              onEdit={() => {
                setApiError(null);
                setModalOpen(true);
              }}
              onAnonymize={() => {
                setAnonymizeError(null);
                setAnonymizeOpen(true);
              }}
            />
            <CustomerProfileTabs detail={data} />
          </>
        )}
      </StateView>

      {data && (
        <CustomerFormModal
          open={modalOpen}
          editing={data.customer as CustomerDirectoryItem}
          isAdmin={isAdmin}
          branches={
            me?.allowed_branches?.length
              ? me.allowed_branches
              : data.customer.primary_branch_id
                ? [
                    {
                      id: data.customer.primary_branch_id,
                      code: "",
                      name: data.customer.primary_branch_name ?? "Chi nhánh",
                      status: "ACTIVE",
                    },
                  ]
                : []
          }
          careOwners={careOwners}
          careOwnersError={careOwnersError}
          onRetryCareOwners={reloadCareOwners}
          tags={customerTags}
          submitting={submitting}
          apiError={apiError}
          onSubmit={handleSave}
          onClose={() => setModalOpen(false)}
        />
      )}
      <ConfirmDialog
        open={anonymizeOpen}
        title="Ẩn danh khách hàng (NĐ 13/2023)"
        description="Hồ sơ sẽ đổi tên thành 'Khách đã ẩn danh', xóa SĐT, địa chỉ, ghi chú, nhãn và đóng các lịch nhắc đang mở. Đơn hàng và doanh thu báo cáo cũ vẫn được giữ nguyên."
        confirmLabel="Xác nhận ẩn danh"
        confirmVariant="danger"
        requireReason
        reasonLabel="Lý do ẩn danh"
        reasonPlaceholder="Nhập lý do ẩn danh khách hàng"
        loading={submitting}
        error={anonymizeError?.general ?? null}
        onCancel={() => {
          setAnonymizeOpen(false);
          setAnonymizeError(null);
        }}
        onConfirm={handleAnonymizeConfirm}
      />
    </div>
  );
}
