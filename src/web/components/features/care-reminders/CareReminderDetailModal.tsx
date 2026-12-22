"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import {
  fetchCareReminderDetail,
  type CareReminderDetail,
} from "@/api/care-reminders";
import { Alert } from "@/components/ui/Alert";
import { Badge, type BadgeTone } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { CareNoteForm } from "@/components/features/care-reminders/CareNoteForm";
import { CareOutcomeForm, createInitialCareOutcomeValues, resolveTasteReason } from "@/components/features/care-reminders/CareOutcomeForm";
import { CareRecentOrdersList } from "@/components/features/care-reminders/CareRecentOrdersList";
import { CustomerCareHistoryList } from "@/components/features/care-reminders/CustomerCareHistoryList";
import {
  formatReminderDate,
  getCareReminderBadge,
} from "@/components/features/care-reminders/care-reminder-utils";
import { addCustomerCareNote } from "@/api/care-reminders";
import { mapApiError, toUiErrorState } from "@/lib/api-error";

export interface CareReminderDetailModalProps {
  reminderId: number | string | null;
  submitting?: boolean;
  onSubmitOutcome?: (payload: {
    outcome_code: "REORDERED" | "STILL_HAS_STOCK" | "TASTE_MISMATCH" | "UNREACHABLE";
    taste_reason?: string | null;
    next_follow_up_date?: string | null;
    note?: string | null;
  }) => Promise<unknown>;
  onSaved?: () => void;
  onClose: () => void;
}

/**
 * Modal chi tiết nhắc mua lại (SCR-15): cập nhật kết quả chăm sóc (UC-26),
 * xem lịch sử đơn & lịch sử chăm sóc, thêm ghi chú khi nhắc đã đóng (`E5`).
 */
export function CareReminderDetailModal({
  reminderId,
  submitting = false,
  onSubmitOutcome,
  onSaved,
  onClose,
}: CareReminderDetailModalProps) {
  const [detail, setDetail] = useState<CareReminderDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{ code: string | null; message: string } | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  useEffect(() => {
    if (reminderId == null) {
      setDetail(null);
      setError(null);
      return;
    }
    let active = true;
    setLoading(true);
    setError(null);
    fetchCareReminderDetail(reminderId)
      .then((res) => {
        if (active) setDetail(res);
      })
      .catch((err) => {
        if (active) setError(toUiErrorState(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reminderId, reloadTick]);

  if (reminderId == null) return null;

  const badge = detail ? getCareReminderBadge(detail) : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Chi tiết lịch nhắc mua lại"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: "rgba(0, 0, 0, 0.45)" }}
      onClick={onClose}
    >
      <div
        className="ncg-card flex max-h-[90vh] w-full max-w-2xl flex-col overflow-y-auto"
        style={{ padding: "var(--space-xl)", gap: "var(--space-lg)" }}
        onClick={(e) => e.stopPropagation()}
      >
        <ModalHeader detail={detail} badge={badge} onClose={onClose} />
        {loading && (
          <p role="status" style={{ color: "var(--color-text-muted)" }}>
            Đang tải chi tiết...
          </p>
        )}
        {!loading && error && <Alert variant="error" code={error.code} message={error.message} />}
        {!loading && detail && (
          <ModalBody
            detail={detail}
            submitting={submitting}
            onSubmitOutcome={onSubmitOutcome}
            onSaved={onSaved}
            onReloadDetail={() => setReloadTick((n) => n + 1)}
            onClose={onClose}
          />
        )}
      </div>
    </div>
  );
}

function ModalHeader({
  detail,
  badge,
  onClose,
}: {
  detail: CareReminderDetail | null;
  badge: { label: string; tone: BadgeTone } | null;
  onClose: () => void;
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div>
        <h2 className="font-semibold" style={{ fontSize: "var(--text-heading-sm)" }}>
          Chi tiết nhắc gọi mua lại
        </h2>
        {detail && badge && (
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <span style={{ color: "var(--color-text-muted)", fontSize: "var(--text-body)" }}>
              {detail.customer_name} · {detail.customer_phone}
            </span>
            <Badge label={badge.label} tone={badge.tone} />
          </div>
        )}
      </div>
      <Button variant="secondary" size="sm" onClick={onClose}>
        Đóng
      </Button>
    </div>
  );
}

function ModalBody({
  detail,
  submitting,
  onSubmitOutcome,
  onSaved,
  onReloadDetail,
  onClose,
}: {
  detail: CareReminderDetail;
  submitting: boolean;
  onSubmitOutcome?: CareReminderDetailModalProps["onSubmitOutcome"];
  onSaved?: () => void;
  onReloadDetail: () => void;
  onClose: () => void;
}) {
  return (
    <>
      <DetailFacts detail={detail} />

      {detail.status === "PENDING" && detail.customer_care_status !== "PAUSED" && (
        <OutcomeSection
          submitting={submitting}
          onSubmitOutcome={onSubmitOutcome}
          onDone={onClose}
        />
      )}

      {detail.status !== "PENDING" && (
        <NoteSection detail={detail} onSaved={onSaved} onReloadDetail={onReloadDetail} />
      )}

      {detail.status === "PENDING" && detail.customer_care_status === "PAUSED" && (
        <Alert
          variant="info"
          message="Khách đang ở trạng thái Tạm dừng nhắc. Chỉ có thể cập nhật ghi chú hoặc bật lại chăm sóc trong hồ sơ khách."
        />
      )}

      <section aria-label="Lịch sử chăm sóc gần nhất">
        <h3 className="font-semibold" style={{ fontSize: "var(--text-body)", marginBottom: "var(--space-sm)" }}>
          Lịch sử chăm sóc gần nhất
        </h3>
        <CustomerCareHistoryList logs={detail.care_logs} />
      </section>

      <section aria-label="Lịch sử đơn hoàn tất gần nhất">
        <h3 className="font-semibold" style={{ fontSize: "var(--text-body)", marginBottom: "var(--space-sm)" }}>
          Lịch sử đơn hoàn tất gần nhất ({detail.recent_orders.length})
        </h3>
        <CareRecentOrdersList orders={detail.recent_orders} />
      </section>

      <div className="flex flex-wrap items-center justify-end gap-2">
        <Link
          href={`/khach-hang/${detail.customer_id}`}
          className="inline-flex items-center justify-center rounded-md font-medium"
          style={{
            paddingInline: "var(--space-lg)",
            paddingBlock: "var(--space-md)",
            minHeight: "44px",
            border: "1px solid var(--color-primary)",
            color: "var(--color-primary)",
          }}
        >
          Hồ sơ 360°
        </Link>
        <Link
          href={`/cham-soc-khach-hang/khach-hang/${detail.customer_id}`}
          className="inline-flex items-center justify-center rounded-md font-medium"
          style={{
            paddingInline: "var(--space-lg)",
            paddingBlock: "var(--space-md)",
            minHeight: "44px",
            border: "1px solid var(--color-border)",
            color: "var(--color-text)",
          }}
        >
          Hồ sơ chăm sóc khách
        </Link>
        <Link
          href={`/don-hang/tao?phone=${encodeURIComponent(detail.customer_phone || "")}`}
          className="inline-flex items-center justify-center rounded-md font-medium"
          style={{
            paddingInline: "var(--space-xl)",
            paddingBlock: "var(--space-lg)",
            minHeight: "44px",
            backgroundColor: "var(--color-primary)",
            color: "var(--color-bg)",
          }}
        >
          Tạo đơn mới cho khách
        </Link>
      </div>
    </>
  );
}

function DetailFacts({ detail }: { detail: CareReminderDetail }) {
  return (
    <dl className="grid gap-3 sm:grid-cols-2" style={{ fontSize: "var(--text-body)" }}>
      <div>
        <dt style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}>Ngày hẹn gọi</dt>
        <dd className="ncg-num font-medium">{formatReminderDate(detail.due_date)}</dd>
      </div>
      <div>
        <dt style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}>Chi nhánh / Phụ trách</dt>
        <dd>
          {detail.branch_name ?? "—"} · {detail.assigned_sale_name ?? "—"}
        </dd>
      </div>
      <div>
        <dt style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}>Đơn hoàn tất gần nhất</dt>
        <dd>
          <Link
            href={`/don-hang/${detail.source_order_id}`}
            className="underline font-medium"
            style={{ color: "var(--color-primary)" }}
          >
            {detail.order_code}
          </Link>{" "}
          ({detail.paid_box_quantity} hộp trả tiền · nhắc sau {detail.reminder_days} ngày)
        </dd>
      </div>
      <div>
        <dt style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}>Liên hệ nhanh</dt>
        <dd>
          <a
            href={`tel:${detail.customer_phone}`}
            className="underline font-medium"
            style={{ color: "var(--color-primary)" }}
          >
            Gọi {detail.customer_phone}
          </a>
        </dd>
      </div>
    </dl>
  );
}

function OutcomeSection({
  submitting,
  onSubmitOutcome,
  onDone,
}: {
  submitting: boolean;
  onSubmitOutcome?: CareReminderDetailModalProps["onSubmitOutcome"];
  onDone: () => void;
}) {
  const [values, setValues] = useState(createInitialCareOutcomeValues);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<{ code: string | null; message: string } | null>(null);

  async function handleSubmit() {
    if (!onSubmitOutcome) return;
    setError(null);
    const nextErrors: Record<string, string> = {};
    if (!values.outcomeCode) {
      nextErrors.outcome_code = "Vui lòng chọn kết quả chăm sóc.";
    }
    if (values.outcomeCode === "STILL_HAS_STOCK" && !values.nextFollowUpDate) {
      nextErrors.next_follow_up_date = "Vui lòng chọn ngày gọi lại.";
    }
    if (values.outcomeCode === "TASTE_MISMATCH" && !resolveTasteReason(values)) {
      nextErrors.taste_reason = "Vui lòng chọn hoặc nhập lý do không hợp khẩu vị.";
    }
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0 || !values.outcomeCode) return;

    try {
      await onSubmitOutcome({
        outcome_code: values.outcomeCode,
        taste_reason: values.outcomeCode === "TASTE_MISMATCH" ? resolveTasteReason(values) : null,
        next_follow_up_date:
          values.outcomeCode === "STILL_HAS_STOCK" || values.outcomeCode === "UNREACHABLE"
            ? values.nextFollowUpDate
            : null,
        note: values.note.trim() || null,
      });
      // Không gọi `onSaved` ở đây: `submitCareOutcome` trong hook đã tự tải lại danh sách
      // (`list.reload()`), gọi thêm sẽ bắn trùng `GET /api/care-reminders`.
      onDone();
    } catch (err) {
      const raw = err as { code?: string | null; message?: string; fieldErrors?: Record<string, string> };
      setError({ code: raw.code ?? null, message: raw.message ?? mapApiError(err).general.message });
      setFieldErrors(raw.fieldErrors ?? {});
    }
  }

  return (
    <section aria-label="Cập nhật kết quả chăm sóc" className="flex flex-col" style={{ gap: "var(--space-md)" }}>
      <h3 className="font-semibold" style={{ fontSize: "var(--text-heading-sm)" }}>
        Cập nhật kết quả chăm sóc
      </h3>
      <CareOutcomeForm
        values={values}
        onChange={(patch) => setValues((prev) => ({ ...prev, ...patch }))}
        fieldErrors={fieldErrors}
        error={error}
        submitting={submitting}
        onSubmit={handleSubmit}
        onCancel={onDone}
      />
    </section>
  );
}

function NoteSection({
  detail,
  onSaved,
  onReloadDetail,
}: {
  detail: CareReminderDetail;
  onSaved?: () => void;
  onReloadDetail: () => void;
}) {
  const reminderId = detail.id;
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<{ code: string | null; message: string } | null>(null);
  const [fieldError, setFieldError] = useState<string | null>(null);

  async function handleSubmit(note: string): Promise<boolean> {
    setSubmitting(true);
    setError(null);
    setFieldError(null);
    try {
      await addCustomerCareNote(detail.customer_id, { note, care_reminder_id: reminderId });
      onSaved?.();
      // Tải lại chi tiết để mục "Lịch sử chăm sóc gần nhất" hiện ngay ghi chú vừa thêm.
      onReloadDetail();
      return true;
    } catch (err) {
      const mapped = mapApiError(err);
      setError(mapped.general);
      setFieldError(mapped.fieldErrors.note ?? null);
      return false;
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section aria-label="Thêm ghi chú chăm sóc" className="flex flex-col" style={{ gap: "var(--space-md)" }}>
      <p style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}>
        Nhắc việc đã đóng — chỉ có thể thêm ghi chú bổ sung vào lịch sử chăm sóc.
      </p>
      <CareNoteForm submitting={submitting} error={error} fieldError={fieldError} onSubmit={handleSubmit} />
    </section>
  );
}

export default CareReminderDetailModal;