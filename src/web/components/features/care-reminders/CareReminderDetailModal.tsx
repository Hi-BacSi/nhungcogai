"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import {
  fetchCareReminderDetail,
  type CareReminderDetail,
} from "@/api/care-reminders";
import { OrderStatusBadge } from "@/components/ui/Badge";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  formatReminderDate,
  getCareReminderBadge,
} from "@/components/features/care-reminders/care-reminder-utils";
import { toUiErrorState } from "@/lib/api-error";
import { formatIsoDateVn } from "@/lib/date-vn";

export interface CareReminderDetailModalProps {
  reminderId: number | string | null;
  onClose: () => void;
}

/**
 * Modal hiển thị chi tiết 1 lịch nhắc mua lại kèm 5 đơn hoàn tất gần nhất của khách.
 */
export function CareReminderDetailModal({
  reminderId,
  onClose,
}: CareReminderDetailModalProps) {
  const [detail, setDetail] = useState<CareReminderDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{ code: string | null; message: string } | null>(null);

  const loadDetail = useCallback(async (id: number | string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchCareReminderDetail(id);
      setDetail(res);
    } catch (err) {
      setDetail(null);
      setError(toUiErrorState(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (reminderId == null) {
      setDetail(null);
      setError(null);
      return;
    }
    void loadDetail(reminderId);
  }, [reminderId, loadDetail]);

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
        className="ncg-card flex max-h-[90vh] w-full max-w-xl flex-col overflow-y-auto"
        style={{ padding: "var(--space-xl)", gap: "var(--space-lg)" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              className="font-semibold"
              style={{ fontSize: "var(--text-heading-sm)", color: "var(--color-text)" }}
            >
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

        {loading && (
          <p role="status" style={{ color: "var(--color-text-muted)" }}>
            Đang tải chi tiết...
          </p>
        )}

        {!loading && error && (
          <Alert
            variant="error"
            code={error.code}
            message={error.message}
            onRetry={() => void loadDetail(reminderId)}
          />
        )}

        {!loading && detail && (
          <>
            <dl
              className="grid gap-3 sm:grid-cols-2"
              style={{ fontSize: "var(--text-body)" }}
            >
              <div>
                <dt style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}>
                  Ngày hẹn gọi
                </dt>
                <dd className="ncg-num font-medium">{formatReminderDate(detail.due_date)}</dd>
              </div>
              <div>
                <dt style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}>
                  Chi nhánh / Phụ trách
                </dt>
                <dd>
                  {detail.branch_name ?? "—"} · {detail.assigned_sale_name ?? "—"}
                </dd>
              </div>
              <div>
                <dt style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}>
                  Đơn hoàn tất gần nhất
                </dt>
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
                <dt style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}>
                  Liên hệ nhanh
                </dt>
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

            <section aria-label="Lịch sử đơn hoàn tất gần nhất">
              <h3
                className="font-semibold"
                style={{ fontSize: "var(--text-body)", marginBottom: "var(--space-sm)" }}
              >
                Lịch sử đơn hoàn tất gần nhất ({detail.recent_orders.length})
              </h3>
              {detail.recent_orders.length === 0 ? (
                <p style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}>
                  Khách chưa có đơn hoàn tất nào khác.
                </p>
              ) : (
                <ul className="flex flex-col" style={{ gap: "var(--space-sm)" }}>
                  {detail.recent_orders.map((o) => (
                    <li
                      key={String(o.id)}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-md px-3 py-2"
                      style={{
                        border: "1px solid var(--color-border)",
                        fontSize: "var(--text-caption)",
                      }}
                    >
                      <div>
                        <Link
                          href={`/don-hang/${o.id}`}
                          className="underline font-medium"
                          style={{ color: "var(--color-primary)" }}
                        >
                          {o.order_code}
                        </Link>{" "}
                        · {o.paid_box_quantity} hộp trả tiền ({o.total_quantity} hộp xuất)
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="ncg-num" style={{ color: "var(--color-text-muted)" }}>
                          {formatIsoDateVn(o.paid_at)}
                        </span>
                        <OrderStatusBadge status={o.status} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <div className="flex flex-wrap items-center justify-end gap-2">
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
        )}
      </div>
    </div>
  );
}

export default CareReminderDetailModal;
