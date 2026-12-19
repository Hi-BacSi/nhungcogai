"use client";

import { useEffect, useState } from "react";

import { getMe, type MeResponse } from "@/api/auth";
import type { DeliveryCard as DeliveryCardData } from "@/api/deliveries";
import { DeliveryCard } from "@/components/features/deliveries/DeliveryCard";
import { CollectPaymentDialog } from "@/components/features/deliveries/CollectPaymentDialog";
import { DeliveryFilterBar } from "@/components/features/deliveries/DeliveryFilterBar";
import { FailDeliveryDialog } from "@/components/features/deliveries/FailDeliveryDialog";
import { Alert } from "@/components/ui/Alert";
import { Pagination } from "@/components/ui/Pagination";
import { StateView } from "@/components/ui/StateView";
import {
  getDefaultDeliveryDateRange,
  useDeliveries,
  type DeliveryTab,
} from "@/hooks/use-deliveries";

/**
 * SCR-08: Đơn giao & Thu tiền (`/giao-hang`, mobile-first, UC-14 + UC-16).
 * Đủ 4 UI states qua `StateView`; tab `Chờ giao / Đang giao`, `Đã hoàn tất hôm nay`,
 * `Giao thất bại`; thu tiền & hoàn tất đơn qua `CollectPaymentDialog`.
 */
export default function DeliveriesPage() {
  const [me, setMe] = useState<MeResponse | null>(null);
  const defaultRange = getDefaultDeliveryDateRange();

  const [tab, setTab] = useState<DeliveryTab>("active");
  const [draftQ, setDraftQ] = useState("");
  const [draftFrom, setDraftFrom] = useState(defaultRange.from);
  const [draftTo, setDraftTo] = useState(defaultRange.to);
  const [draftBranchId, setDraftBranchId] = useState("");
  const [applied, setApplied] = useState({
    q: "",
    from: defaultRange.from,
    to: defaultRange.to,
    branch_id: "",
    page: 1,
    limit: 20,
  });

  const [failTarget, setFailTarget] = useState<DeliveryCardData | null>(null);
  const [payTarget, setPayTarget] = useState<DeliveryCardData | null>(null);
  const [paySuccess, setPaySuccess] = useState<string | null>(null);
  const [startError, setStartError] = useState<{ code: string | null; message: string } | null>(
    null,
  );

  useEffect(() => {
    let active = true;
    getMe()
      .then((res) => {
        if (active) setMe(res);
      })
      .catch(() => {
        // 401 đã được client.ts chuyển về /login.
      });
    return () => {
      active = false;
    };
  }, []);

  const {
    data,
    meta,
    isLoading,
    error,
    refetch,
    actionLoadingId,
    actionError,
    clearActionError,
    submitStartDelivery,
    submitFailDelivery,
    submitCollectPayment,
  } = useDeliveries({
    tab,
    branch_id: applied.branch_id || null,
    q: applied.q || null,
    from: applied.from || null,
    to: applied.to || null,
    page: applied.page,
    limit: applied.limit,
  });

  function handleApply() {
    setPaySuccess(null);
    setApplied((prev) => ({
      ...prev,
      q: draftQ.trim(),
      from: draftFrom,
      to: draftTo,
      branch_id: draftBranchId,
      page: 1,
    }));
  }

  function handleReset() {
    setPaySuccess(null);
    const range = getDefaultDeliveryDateRange();
    setDraftQ("");
    setDraftFrom(range.from);
    setDraftTo(range.to);
    setDraftBranchId("");
    setApplied({ q: "", from: range.from, to: range.to, branch_id: "", page: 1, limit: 20 });
  }

  async function handleStart(card: DeliveryCardData) {
    setStartError(null);
    const ok = await submitStartDelivery(card.id);
    if (!ok) {
      setStartError({
        code: "APP-000",
        message: "Không thể bắt đầu giao đơn này. Vui lòng tải lại danh sách và thử lại.",
      });
    }
  }

  return (
    <div className="flex flex-col" style={{ gap: "var(--space-xl)" }}>
      <div>
        <h1
          className="font-semibold"
          style={{ color: "var(--color-text)", fontSize: "var(--text-heading-page)" }}
        >
          Đơn giao &amp; Thu tiền
        </h1>
        <p style={{ color: "var(--color-text-muted)", fontSize: "var(--text-body)" }}>
          Danh sách đơn chờ giao, đang giao, đã hoàn tất hôm nay và giao thất bại chờ hoàn tủ.
        </p>
      </div>

      <DeliveryFilterBar
        me={me}
        tab={tab}
        draftQ={draftQ}
        draftFrom={draftFrom}
        draftTo={draftTo}
        draftBranchId={draftBranchId}
        onTabChange={(nextTab) => {
          setTab(nextTab);
          setPaySuccess(null);
          setApplied((prev) => ({ ...prev, page: 1 }));
        }}
        onDraftQChange={setDraftQ}
        onDraftFromChange={setDraftFrom}
        onDraftToChange={setDraftTo}
        onDraftBranchIdChange={setDraftBranchId}
        onApply={handleApply}
        onReset={handleReset}
        onReload={refetch}
        loading={isLoading}
      />

      {startError && <Alert variant="error" code={startError.code} message={startError.message} />}
      {paySuccess && <Alert variant="success" message={paySuccess} />}
      {actionError && (
        <Alert
          variant="error"
          code={actionError.code ?? null}
          message={actionError.message}
        />
      )}

      <StateView
        isLoading={isLoading}
        error={error}
        isEmpty={!isLoading && !error && data.length === 0}
        onRetry={refetch}
        emptyTitle="Không có đơn nào cần giao hoặc chờ thu tiền"
        emptyDescription="Thử đổi tab hoặc nới rộng khoảng ngày để xem thêm đơn giao."
      >
        <div className="flex flex-col" style={{ gap: "var(--space-lg)" }}>
          {data.map((card) => (
            <DeliveryCard
              key={String(card.id)}
              card={card}
              me={me}
              actionLoading={actionLoadingId === String(card.id)}
              onStartDelivery={handleStart}
              onOpenFailDialog={(target) => {
                clearActionError();
                setFailTarget(target);
              }}
              onOpenPayDialog={(target) => {
                clearActionError();
                setPaySuccess(null);
                setPayTarget(target);
              }}
            />
          ))}
          <Pagination
            meta={meta}
            disabled={isLoading}
            onPageChange={(nextPage) =>
              setApplied((prev) => ({ ...prev, page: nextPage }))
            }
          />
        </div>
      </StateView>

      <FailDeliveryDialog
        open={failTarget !== null}
        orderCode={failTarget?.order_code ?? ""}
        loading={failTarget !== null && actionLoadingId === String(failTarget.id)}
        error={actionError}
        onCancel={() => {
          clearActionError();
          setFailTarget(null);
        }}
        onConfirm={async (reason) => {
          if (!failTarget) return;
          const ok = await submitFailDelivery(failTarget.id, reason);
          if (ok) setFailTarget(null);
        }}
      />

      <CollectPaymentDialog
        open={payTarget !== null}
        orderCode={payTarget?.order_code ?? ""}
        customerName={
          payTarget ? (payTarget.customer_name ?? payTarget.customer_name_snapshot) : ""
        }
        totalPayableVnd={
          payTarget ? (payTarget.total_amount_vnd ?? payTarget.total_payable_vnd) : 0
        }
        loading={payTarget !== null && actionLoadingId === String(payTarget.id)}
        error={actionError}
        onCancel={() => {
          clearActionError();
          setPayTarget(null);
        }}
        onConfirm={async (payload) => {
          if (!payTarget) return;
          const res = await submitCollectPayment(payTarget.id, payload);
          if (res) {
            const base = `Đã xác nhận thu tiền & Hoàn tất đơn #${payTarget.order_code}.`;
            const loyaltyNote = res.loyalty.redeemed
              ? " Đã tặng 2 hũ · thẻ về 0/5."
              : res.loyalty.stamp_count > 0
                ? ` Thẻ tích điểm hiện tại: ${res.loyalty.stamp_count}/5.`
                : "";
            setPaySuccess(`${base}${loyaltyNote}`);
            setPayTarget(null);
          }
        }}
      />
    </div>
  );
}
