"use client";

import { useMemo, useState } from "react";

import type { CashbookDirection, CashbookSourceType, PaymentChannel } from "@/api/cashbook";
import { CashbookEntriesTable } from "@/components/features/cashbook/CashbookEntriesTable";
import { CashbookSummaryCards } from "@/components/features/cashbook/CashbookSummaryCards";
import { CodRemittanceSection } from "@/components/features/cashbook/CodRemittanceSection";
import { OpeningBalanceModal } from "@/components/features/cashbook/OpeningBalanceModal";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { StateView } from "@/components/ui/StateView";
import { useCashbook } from "@/hooks/use-cashbook";

/**
 * SCR-12: Sổ quỹ & Nộp tiền thu hộ (`/quy-chi-nhanh`, UC-31 v1.1).
 */
export default function CashbookPage() {
  const {
    me,
    branches,
    isBranchLocked,
    lockedBranchId,
    canViewCashbook,
    canViewCod,
    canSubmitCod,
    canReconcile,
    isAdmin,
    summary,
    entries,
    entriesMeta,
    remittances,
    remittancesMeta,
    remittancesSummary,
    loading,
    codLoading,
    openingSubmitting,
    error,
    codError,
    initError,
    params,
    setParams,
    setCodParams,
    refetchCashbook,
    refetchCod,
    submitCodRemittance,
    submitOpeningBalance,
    reloadMe,
  } = useCashbook();

  const [openingOpen, setOpeningOpen] = useState(false);
  const [openingNotice, setOpeningNotice] = useState<string | null>(null);

  const isShipperOnly = useMemo(() => {
    if (!me) return false;
    return !canViewCashbook && me.roles.some((r) => r.role_code === "SHIPPER");
  }, [me, canViewCashbook]);

  const pendingByChannel = remittancesSummary.pending_by_channel ?? {
    CASH: 0,
    BANK_TRANSFER: 0,
    total_vnd: 0,
  };

  const branchLabel = useMemo(() => {
    if (!me) return "Toàn hệ thống";
    if (isBranchLocked && branches[0]) return branches[0].name;
    if (params.branch_id) {
      return branches.find((b) => String(b.id) === params.branch_id)?.name ?? "Toàn hệ thống";
    }
    return "Toàn hệ thống";
  }, [me, isBranchLocked, branches, params.branch_id]);

  function handleViewSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (params.page > 1) {
      setParams((prev) => ({ ...prev, page: 1 }));
      return;
    }
    setParams((prev) => ({ ...prev, page: 1 }));
    void refetchCashbook();
    if (canViewCod) void refetchCod();
  }

  return (
    <div className="flex flex-col" style={{ gap: "var(--space-xl)" }}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1
            className="font-semibold"
            style={{ color: "var(--color-text)", fontSize: "var(--text-heading-page)" }}
          >
            Sổ quỹ &amp; Nộp tiền thu hộ
          </h1>
          <p style={{ color: "var(--color-text-muted)", fontSize: "var(--text-body)" }}>
            Phạm vi: {isShipperOnly ? "Khoản thu hộ của chính tôi" : branchLabel}
          </p>
        </div>
        {isAdmin && (
          <Button
            type="button"
            variant="primary"
            className="ncg-touch-target"
            onClick={() => {
              setOpeningNotice(null);
              setOpeningOpen(true);
            }}
          >
            + Nhập số dư đầu kỳ
          </Button>
        )}
      </div>

      {openingNotice && <Alert variant="success" message={openingNotice} />}

      {initError && (
        <Alert
          variant="error"
          code={initError.code ?? null}
          message={initError.message}
          onRetry={() => void reloadMe()}
        />
      )}

      {me && !canViewCod && (
        <Alert
          variant="error"
          code="AUTH-002"
          message="Không đủ quyền theo chức vụ và phạm vi chi nhánh."
        />
      )}

      {me && canViewCod && (
        <>
          {!isShipperOnly && (
            <form
              onSubmit={handleViewSubmit}
              className="ncg-card flex flex-wrap items-end gap-3"
              style={{
                padding: "var(--space-lg)",
                border: "1px solid var(--color-border)",
                borderRadius: "var(--radius-card)",
                backgroundColor: "var(--color-bg)",
              }}
            >
              {!isBranchLocked && branches.length > 0 && (
                <div className="min-w-[180px] flex-1">
                  <Select
                    id="cashbook-branch-filter"
                    label="Chi nhánh"
                    value={params.branch_id}
                    onChange={(e) =>
                      setParams((prev) => ({ ...prev, branch_id: e.target.value, page: 1 }))
                    }
                  >
                    <option value="">Toàn hệ thống</option>
                    {branches.map((b) => (
                      <option key={b.id} value={String(b.id)}>
                        {b.name}
                      </option>
                    ))}
                  </Select>
                </div>
              )}

              <div className="min-w-[160px]">
                <Input
                  id="cashbook-from-date"
                  label="Từ ngày"
                  type="date"
                  value={params.from}
                  onChange={(e) =>
                    setParams((prev) => ({ ...prev, from: e.target.value, page: 1 }))
                  }
                />
              </div>

              <div className="min-w-[160px]">
                <Input
                  id="cashbook-to-date"
                  label="Đến ngày"
                  type="date"
                  value={params.to}
                  onChange={(e) =>
                    setParams((prev) => ({ ...prev, to: e.target.value, page: 1 }))
                  }
                />
              </div>

              <Button type="submit" variant="primary" disabled={loading}>
                Xem
              </Button>
            </form>
          )}

          {canViewCashbook && (
            <StateView
              isLoading={loading && !summary}
              error={error && !summary ? error : null}
              isEmpty={false}
              onRetry={() => void refetchCashbook()}
            >
              {summary && (
                <CashbookSummaryCards summary={summary} canReconcile={canReconcile} />
              )}
            </StateView>
          )}

          {canViewCashbook && (
            <div className="flex flex-col" style={{ gap: "var(--space-md)" }}>
              <h2
                className="font-semibold"
                style={{ color: "var(--color-text)", fontSize: "var(--text-heading-sm)" }}
              >
                Dòng tiền trong kỳ
              </h2>
              <CashbookEntriesTable
                items={entries}
                meta={entriesMeta}
                loading={loading}
                error={error}
                directionFilter={params.direction}
                channelFilter={params.payment_channel}
                sourceFilter={params.source_type}
                showBranchColumn={!isBranchLocked && !params.branch_id}
                onDirectionChange={(val: CashbookDirection | "") =>
                  setParams((prev) => ({ ...prev, direction: val, page: 1 }))
                }
                onChannelChange={(val: PaymentChannel | "") =>
                  setParams((prev) => ({ ...prev, payment_channel: val, page: 1 }))
                }
                onSourceChange={(val: CashbookSourceType | "") =>
                  setParams((prev) => ({ ...prev, source_type: val, page: 1 }))
                }
                onRetry={() => void refetchCashbook()}
                onPageChange={(nextPage) => setParams((prev) => ({ ...prev, page: nextPage }))}
              />
            </div>
          )}

          <CodRemittanceSection
            items={remittances}
            meta={remittancesMeta}
            loading={codLoading}
            error={codError}
            pendingByChannel={pendingByChannel}
            canSubmit={canSubmitCod}
            branches={branches}
            isBranchLocked={isBranchLocked}
            lockedBranchId={lockedBranchId}
            selectedBranchId={params.branch_id}
            isShipperOnly={isShipperOnly}
            onRetry={() => void refetchCod()}
            onPageChange={(page) => setCodParams((prev) => ({ ...prev, page }))}
            onSubmit={async (payload) => {
              await submitCodRemittance(payload);
            }}
          />
        </>
      )}

      {isAdmin && openingOpen && (
        <OpeningBalanceModal
          open={openingOpen}
          branches={branches}
          defaultBranchId={params.branch_id || String(branches[0]?.id ?? "")}
          submitting={openingSubmitting}
          onClose={() => setOpeningOpen(false)}
          onSubmit={async (payload) => {
            const res = await submitOpeningBalance(payload);
            return res ? { outOfRange: res.outOfRange } : null;
          }}
          onSuccess={(msg) => setOpeningNotice(msg)}
        />
      )}
    </div>
  );
}
