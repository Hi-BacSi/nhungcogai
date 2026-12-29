"use client";

import { useCallback, useRef, useState } from "react";
import { submitLandingOrder } from "@/api/landing-orders";
import { buildZaloOrderMessage, copyTextSafely, type LandingOrderValues } from "@/lib/landing-zalo";

export interface LandingOrderOutcome {
  ok: boolean;
  title: string;
  notice: string;
  message: string;
  copied: boolean;
}

export function useLandingOrder() {
  const submittingRef = useRef(false);
  const [submitting, setSubmitting] = useState(false);
  const [outcome, setOutcome] = useState<LandingOrderOutcome | null>(null);

  const resetOutcome = useCallback(() => {
    submittingRef.current = false;
    setSubmitting(false);
    setOutcome(null);
  }, []);

  const submitOrder = useCallback(async (values: LandingOrderValues, website = "") => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    const fallbackMessage = buildZaloOrderMessage(values);
    try {
      const [result, copied] = await Promise.all([
        submitLandingOrder(values, website),
        copyTextSafely(fallbackMessage),
      ]);
      setOutcome({
        ok: result.ok,
        title: result.ok ? "Đã tiếp nhận đơn đặt hàng!" : "Chưa gửi được thông báo tự động",
        notice: result.message,
        message: fallbackMessage,
        copied,
      });
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }, []);

  const copyAgain = useCallback(() => {
    setOutcome((prev) => {
      if (!prev) return prev;
      copyTextSafely(prev.message).then((ok) =>
        setOutcome((cur) => (cur ? { ...cur, copied: ok } : cur)),
      );
      return prev;
    });
  }, []);

  return { submitting, outcome, submitOrder, copyAgain, resetOutcome };
}
