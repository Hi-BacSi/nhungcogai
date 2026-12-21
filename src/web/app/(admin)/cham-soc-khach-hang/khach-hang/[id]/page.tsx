"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";

import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Pagination } from "@/components/ui/Pagination";
import { StateView } from "@/components/ui/StateView";
import { CareNoteForm } from "@/components/features/care-reminders/CareNoteForm";
import { CustomerCareHistoryList } from "@/components/features/care-reminders/CustomerCareHistoryList";
import { formatReminderDate } from "@/components/features/care-reminders/care-reminder-utils";
import { useCustomerCareHistory } from "@/hooks/use-customer-care-history";

/**
 * Trang hồ sơ & lịch sử chăm sóc khách (`/cham-soc-khach-hang/khach-hang/[id]`, UC-26, TC-108).
 */
export default function CustomerCareProfilePage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const customerId = params?.id ?? "";
  const {
    data,
    meta,
    setPage,
    loading,
    error,
    noteError,
    noteFieldError,
    resumeError,
    submitting,
    reload,
    addNote,
    resumeCare,
  } = useCustomerCareHistory(customerId);

  const [notice, setNotice] = useState<string | null>(null);
  const customer = data?.customer ?? null;
  const isPaused = customer?.care_status === "PAUSED";

  async function handleResume() {
    const ok = await resumeCare();
    if (ok) {
      setNotice("Đã bật lại chăm sóc cho khách.");
      // `resumeCare()` trong hook đã tự gọi `load(page, { silent: true })`,
      // gọi thêm `reload()` sẽ bắn trùng `GET /api/customers/:id/care-history`.
    }
  }

  async function handleAddNote(note: string): Promise<boolean> {
    const ok = await addNote(note);
    setNotice(ok ? "Đã lưu ghi chú chăm sóc." : null);
    return ok;
  }

  return (
    <div className="flex flex-col" style={{ gap: "var(--space-xl)" }}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-semibold" style={{ fontSize: "var(--text-heading-page)" }}>
            Hồ sơ chăm sóc khách hàng
          </h1>
          <p style={{ color: "var(--color-text-muted)", fontSize: "var(--text-body)" }}>
            Trạng thái chăm sóc, lịch sử các lần gọi và ghi chú bổ sung của khách.
          </p>
        </div>
        <Button variant="secondary" onClick={() => router.push("/cham-soc-khach-hang")}>
          ← Về danh sách nhắc gọi
        </Button>
      </div>

      <StateView
        isLoading={loading}
        error={error}
        isEmpty={!loading && !error && !customer}
        onRetry={reload}
        emptyTitle="Không tìm thấy khách hàng"
        emptyDescription="Khách có thể đã bị xóa hoặc bạn không có quyền xem hồ sơ này."
      >
        {customer && (
          <div className="flex flex-col" style={{ gap: "var(--space-xl)" }}>
            {notice && <Alert variant="success" message={notice} />}

            <section
              className="ncg-card flex flex-col"
              style={{ padding: "var(--space-xl)", gap: "var(--space-md)" }}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-semibold" style={{ fontSize: "var(--text-heading-sm)" }}>
                    {customer.full_name}
                  </h2>
                  <a
                    href={`tel:${customer.phone}`}
                    className="underline"
                    style={{ color: "var(--color-primary)", minHeight: "44px", display: "inline-flex", alignItems: "center" }}
                  >
                    {customer.phone}
                  </a>
                </div>
                <Badge
                  label={isPaused ? "Tạm dừng nhắc" : "Đang chăm sóc"}
                  tone={isPaused ? "warning" : "success"}
                />
              </div>

              <dl className="grid gap-3 sm:grid-cols-2" style={{ fontSize: "var(--text-body)" }}>
                <div>
                  <dt style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}>
                    Người phụ trách
                  </dt>
                  <dd>{customer.care_owner_name ?? "—"}</dd>
                </div>
                <div>
                  <dt style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}>
                    Thẻ tích điểm
                  </dt>
                  <dd className="ncg-num">{customer.loyalty_stamp_count}/5 lần</dd>
                </div>
                <div>
                  <dt style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}>
                    Địa chỉ giao gần nhất
                  </dt>
                  <dd>{customer.default_address ?? "—"}</dd>
                </div>
                <div>
                  <dt style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}>
                    Lý do tạm dừng nhắc
                  </dt>
                  <dd>{isPaused ? customer.care_pause_reason ?? "—" : "—"}</dd>
                </div>
                {data?.active_reminder && (
                  <div>
                    <dt style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}>
                      Nhắc việc đang mở
                    </dt>
                    <dd>
                      Hẹn gọi {formatReminderDate(data.active_reminder.due_date)} ·{" "}
                      {data.active_reminder.order_code}
                    </dd>
                  </div>
                )}
              </dl>

              {resumeError && <Alert variant="error" code={resumeError.code} message={resumeError.message} />}

              <div className="flex flex-wrap gap-2">
                <Link
                  href={`/don-hang/tao?phone=${encodeURIComponent(customer.phone)}`}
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
                  Tạo đơn mới cho khách
                </Link>
                {isPaused && (
                  <Button
                    variant="secondary"
                    loading={submitting}
                    loadingText="Đang bật lại..."
                    onClick={handleResume}
                  >
                    Bật lại chăm sóc
                  </Button>
                )}
              </div>
            </section>

            <section
              className="ncg-card flex flex-col"
              style={{ padding: "var(--space-xl)", gap: "var(--space-md)" }}
            >
              <h2 className="font-semibold" style={{ fontSize: "var(--text-heading-sm)" }}>
                Thêm ghi chú chăm sóc
              </h2>
              <CareNoteForm
                submitting={submitting}
                error={noteError}
                fieldError={noteFieldError}
                onSubmit={handleAddNote}
              />
            </section>

            <section
              className="ncg-card flex flex-col"
              style={{ padding: "var(--space-xl)", gap: "var(--space-md)" }}
            >
              <h2 className="font-semibold" style={{ fontSize: "var(--text-heading-sm)" }}>
                Lịch sử chăm sóc ({meta.total})
              </h2>
              <CustomerCareHistoryList logs={data?.data ?? []} />
              <Pagination meta={meta} disabled={loading} onPageChange={setPage} />
            </section>
          </div>
        )}
      </StateView>
    </div>
  );
}