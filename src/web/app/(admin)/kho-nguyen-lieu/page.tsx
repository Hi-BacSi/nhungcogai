"use client";

import Link from "next/link";
import { useState } from "react";

import { IngredientAdjustForm } from "@/components/features/ingredients/IngredientAdjustForm";
import { IngredientCatalogSection } from "@/components/features/ingredients/IngredientCatalogSection";
import { IngredientReceiptDeleteModal } from "@/components/features/ingredients/IngredientReceiptDeleteModal";
import { IngredientReceiptEditModal } from "@/components/features/ingredients/IngredientReceiptEditModal";
import { IngredientReceiptForm } from "@/components/features/ingredients/IngredientReceiptForm";
import { IngredientReceiptsTable, IngredientStockTable } from "@/components/features/ingredients/IngredientTables";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Pagination } from "@/components/ui/Pagination";
import { Select } from "@/components/ui/Select";
import { StateView } from "@/components/ui/StateView";
import { useIngredients } from "@/hooks/use-ingredients";

/**
 * SCR-19: Kho nguyên liệu (`/kho-nguyen-lieu`, UC-38).
 * Đủ 4 UI states qua `StateView`, đọc phân trang từ `meta`.
 */
export default function IngredientsPage() {
  const state = useIngredients();
  const {
    me, ingredients, stock, receipts, receiptMeta, loading, error, initError,
    params, setParams, isAdmin, canWrite, canView, submitting, refetch, reloadReference,
    submitCreateIngredient, submitUpdateIngredient, submitCreateReceipt, submitAdjustStock,
    submitUpdateReceipt, submitDeleteReceipt,
  } = state;
  const [notice, setNotice] = useState<string | null>(null);
  const [editingReceipt, setEditingReceipt] = useState<(typeof receipts)[number] | null>(null);
  const [deletingReceipt, setDeletingReceipt] = useState<(typeof receipts)[number] | null>(null);

  const isBranchLocked = !me?.roles.some((r) => r.scope_type === "GLOBAL");
  const lockedBranchId = String(me?.allowed_branches[0]?.id ?? "");
  const branchLabel = (branchId: number) =>
    stock.find((s) => s.branch_id === branchId)?.branch_name ?? `Chi nhánh #${branchId}`;

  return (
    <div className="flex flex-col" style={{ gap: "var(--space-xl)" }}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-semibold" style={{ color: "var(--color-text)", fontSize: "var(--text-heading-page)" }}>
            Kho nguyên liệu
          </h1>
          <p style={{ color: "var(--color-text-muted)", fontSize: "var(--text-body)" }}>
            Nhập kho theo từng chi nhánh, xem tồn hiện tại, lô nhập FIFO và kiểm kê điều chỉnh.
          </p>
        </div>
        <Link href="/me-nau">
          <Button variant="secondary">← Mẻ nấu</Button>
        </Link>
      </div>

      {initError && (
        <Alert variant="error" code={initError.code ?? null} message={initError.message} onRetry={() => void reloadReference()} />
      )}
      {me && !canView && (
        <Alert variant="error" code="AUTH-002" message="Không đủ quyền theo chức vụ và phạm vi chi nhánh." />
      )}
      {!canWrite && canView && (
        <Alert variant="info" message="Tài khoản Kế toán chỉ được xem và đối soát tồn kho nguyên liệu." />
      )}
      {notice && <Alert variant="success" message={notice} />}

      {me && isAdmin && (
        <IngredientCatalogSection
          ingredients={ingredients}
          submitting={submitting}
          onCreate={submitCreateIngredient}
          onUpdate={submitUpdateIngredient}
          onSuccess={(msg) => { setNotice(msg); }}
        />
      )}

      {me && canWrite && (
        <>
          <IngredientReceiptForm
            branches={me.allowed_branches as Array<{ id: number | string; code: string; name: string; status: string }>}
            ingredients={ingredients}
            isAdmin={isAdmin}
            isBranchLocked={isBranchLocked}
            lockedBranchId={lockedBranchId}
            submitting={submitting}
            onSubmit={submitCreateReceipt}
            onSuccess={() => { setNotice("Đã lưu phiếu nhập kho nguyên liệu thành công."); }}
          />
          <IngredientAdjustForm
            stock={stock}
            ingredients={ingredients}
            isAdmin={isAdmin}
            isBranchLocked={isBranchLocked}
            lockedBranchId={lockedBranchId}
            submitting={submitting}
            onSubmit={submitAdjustStock}
            onSuccess={() => { setNotice("Đã ghi nhận kiểm kê điều chỉnh tồn kho."); }}
          />
        </>
      )}

      <div className="flex flex-wrap items-end gap-3">
        {!isBranchLocked && (
          <div className="w-48">
            <Select
              id="flt-branch"
              label="Chi nhánh"
              value={params.branch_id}
              onChange={(e) => setParams({ branch_id: e.target.value, page: 1 })}
            >
              <option value="">Tất cả chi nhánh</option>
              {(me?.allowed_branches ?? []).map((b) => (
                <option key={b.id} value={String(b.id)}>{b.name}</option>
              ))}
            </Select>
          </div>
        )}
        <Input id="flt-from" label="Từ ngày" type="date" value={params.from} onChange={(e) => setParams({ from: e.target.value, page: 1 })} />
        <Input id="flt-to" label="Đến ngày" type="date" value={params.to} onChange={(e) => setParams({ to: e.target.value, page: 1 })} />
        <Button variant="secondary" onClick={() => void refetch()}>Tải lại</Button>
      </div>

      <StateView
        isLoading={loading}
        error={error}
        isEmpty={!loading && !error && receipts.length === 0}
        onRetry={() => void refetch()}
        emptyTitle="Kho nguyên liệu chưa có phiếu nhập nào"
        emptyDescription="Tạo phiếu nhập kho đầu tiên cho chi nhánh để bắt đầu theo dõi tồn nguyên liệu."
      >
        <div className="flex flex-col" style={{ gap: "var(--space-xl)" }}>
          <IngredientStockTable stock={stock} branchLabel={branchLabel} />
          <IngredientReceiptsTable
            receipts={receipts}
            canWrite={canWrite}
            onEdit={(receipt) => setEditingReceipt(receipt)}
            onDelete={(receipt) => setDeletingReceipt(receipt)}
          />
          <Pagination meta={receiptMeta} disabled={loading} onPageChange={(page) => setParams({ page })} />
        </div>
      </StateView>

      {editingReceipt && (
        <IngredientReceiptEditModal
          key={editingReceipt.id}
          receipt={editingReceipt}
          ingredients={ingredients}
          isAdmin={isAdmin}
          submitting={submitting}
          onClose={() => setEditingReceipt(null)}
          onSubmit={submitUpdateReceipt}
          onSuccess={(msg) => { setNotice(msg); }}
        />
      )}
      {deletingReceipt && (
        <IngredientReceiptDeleteModal
          key={deletingReceipt.id}
          receipt={deletingReceipt}
          submitting={submitting}
          onClose={() => setDeletingReceipt(null)}
          onConfirm={submitDeleteReceipt}
          onSuccess={() => { setNotice("Đã xóa phiếu nhập kho và ghi bù trừ sổ kho/sổ quỹ."); }}
        />
      )}
    </div>
  );
}
