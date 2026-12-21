"use client";

import { useState } from "react";

import { collectPayment } from "@/api/deliveries";
import { CollectPaymentDialog } from "@/components/features/deliveries/CollectPaymentDialog";
import { formatPaymentSuccessNotice } from "@/components/features/orders/order-utils";
import { Button } from "@/components/ui/Button";
import { toUiErrorState, type UiActionError } from "@/lib/api-error";

export interface PrepPaymentActionProps {
  orderId: number | string;
  orderCode: string;
  customerName: string;
  totalPayableVnd: number;
  canPrep: boolean;
  outerLoading: boolean;
  onSuccess: (notice: string) => void;
}

/** Nút thu tiền tại quầy & hộp thoại xác nhận thu tiền (`UC-16` trên `SCR-07`). */
export function PrepPaymentAction({
  orderId,
  orderCode,
  customerName,
  totalPayableVnd,
  canPrep,
  outerLoading,
  onSuccess,
}: PrepPaymentActionProps) {
  const [payDialogOpen, setPayDialogOpen] = useState(false);
  const [payLoading, setPayLoading] = useState(false);
  const [payError, setPayError] = useState<UiActionError | null>(null);

  if (!canPrep) return null;

  async function handleConfirmPayment(payload: {
    payment_method: "CASH" | "BANK_TRANSFER";
    amount_paid_vnd: number;
    note?: string | null;
  }): Promise<void> {
    setPayLoading(true);
    setPayError(null);
    try {
      const res = await collectPayment(orderId, payload);
      setPayDialogOpen(false);
      onSuccess(formatPaymentSuccessNotice(res));
    } catch (err) {
      setPayError(toUiErrorState(err));
    } finally {
      setPayLoading(false);
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant="primary"
          disabled={outerLoading || payLoading}
          onClick={() => {
            setPayError(null);
            setPayDialogOpen(true);
          }}
        >
          Thu tiền tại quầy &amp; Hoàn tất
        </Button>
        <p
          style={{
            color: "var(--color-text-muted)",
            fontSize: "var(--text-caption)",
          }}
        >
          Khách tự ghé lấy tại quầy — xác nhận thu tiền để hoàn tất đơn và chốt Thẻ
          tích điểm.
        </p>
      </div>

      <CollectPaymentDialog
        open={payDialogOpen}
        orderCode={orderCode}
        customerName={customerName}
        totalPayableVnd={totalPayableVnd}
        loading={payLoading}
        error={payError}
        onCancel={() => {
          if (payLoading) return;
          setPayError(null);
          setPayDialogOpen(false);
        }}
        onConfirm={handleConfirmPayment}
      />
    </>
  );
}

export default PrepPaymentAction;
