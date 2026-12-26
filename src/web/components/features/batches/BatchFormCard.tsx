"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";

import type { AuthBranchSummary, MeResponse } from "@/api/auth";
import type {
  BatchItem,
  CreateBatchPayload,
  FundingSource,
  IngredientCostSource,
  RecipePreviewResponse,
} from "@/api/batches";
import type { ProductOption } from "@/api/products";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { MoneyText } from "@/components/ui/MoneyText";
import { addDaysToYmd, formatTodayVnYmd, formatYmdVn } from "@/lib/date-vn";
import { mapApiError, type UiActionError } from "@/lib/api-error";
import {
  computeUnitActualCost,
  DEFAULT_REF_COST_VND,
  isAbnormalUnitCost,
} from "@/components/features/batches/batch-utils";
import { BatchFormFields } from "@/components/features/batches/BatchFormFields";
import { useBatchRecipePreview } from "@/hooks/use-batch-recipe-preview";

const VALIDATION_MESSAGE =
  "Dữ liệu chưa hợp lệ, vui lòng kiểm tra lại các trường được đánh dấu.";
const NOTE_MAX_LENGTH = 500;

export interface BatchFormCardProps {
  me: MeResponse | null;
  products: ProductOption[];
  branches: AuthBranchSummary[];
  onSubmit: (payload: CreateBatchPayload) => Promise<BatchItem>;
  onPreviewRecipe: (payload: {
    branch_id?: number;
    product_id: number;
    initial_quantity: number;
    overrides?: Array<{ ingredient_id: number; quantity: number }>;
  }) => Promise<RecipePreviewResponse>;
}

function mergePurchaseNote(note: string | null | undefined, reason: string): string | null {
  const extra = reason.trim();
  if (extra === "") return note ?? null;
  const base = (note ?? "").trim();
  const merged = base === "" ? extra : `${base} — ${extra}`;
  return merged.slice(0, NOTE_MAX_LENGTH);
}

function validateBatchForm({
  branchId, productId, cookedDate, quantityRaw, costRaw, costSource,
}: {
  branchId: string; productId: string; cookedDate: string;
  quantityRaw: string; costRaw: string; costSource: IngredientCostSource;
}): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!branchId) errors.branch_id = VALIDATION_MESSAGE;
  if (!productId) errors.product_id = VALIDATION_MESSAGE;
  if (!cookedDate) errors.cooked_date = VALIDATION_MESSAGE;
  if (quantityRaw.trim() === "") errors.initial_quantity = VALIDATION_MESSAGE;
  if (costSource === "MANUAL" && costRaw.trim() === "") {
    errors.ingredient_cost_vnd = VALIDATION_MESSAGE;
  }
  return errors;
}

/** Form ghi nhận mẻ nấu mới (`SCR-03`, hỗ trợ `MANUAL` và `RECIPE` FIFO v1.7). */
export function BatchFormCard({
  me, products, branches, onSubmit, onPreviewRecipe,
}: BatchFormCardProps) {
  const roleCodes = useMemo(
    () => new Set((me?.roles ?? []).map((role) => role.role_code)),
    [me],
  );
  const isAdmin = roleCodes.has("ADMIN");
  const ownBranch = useMemo(() => {
    const assignment = (me?.roles ?? []).find(
      (role) => role.role_code === "BRANCH_OPS" && role.branch_id != null,
    );
    if (!assignment) return null;
    return branches.find((b) => String(b.id) === String(assignment.branch_id)) ?? {
      id: assignment.branch_id as number,
      code: assignment.branch_code ?? "",
      name: assignment.branch_name ?? "",
      status: "ACTIVE",
    };
  }, [me, branches]);

  const [branchId, setBranchId] = useState("");
  const [productId, setProductId] = useState("");
  const [cookedDate, setCookedDate] = useState(() => formatTodayVnYmd());
  const [quantityRaw, setQuantityRaw] = useState("");
  const [costSource, setCostSource] = useState<IngredientCostSource>("MANUAL");
  const [costRaw, setCostRaw] = useState("");
  const [fundingSource, setFundingSource] = useState<FundingSource>("BRANCH_FUND");
  const [purchaseNote, setPurchaseNote] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState<UiActionError | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [pendingPayload, setPendingPayload] = useState<CreateBatchPayload | null>(null);

  const recipeState = useBatchRecipePreview({
    costSource, branchId, productId, quantityRaw, previewBatchRecipe: onPreviewRecipe,
  });

  useEffect(() => {
    setProductId((prev) => prev || (products[0] ? String(products[0].id) : ""));
  }, [products]);

  useEffect(() => {
    if (branchId) return;
    if (!isAdmin && ownBranch) return setBranchId(String(ownBranch.id));
    const activeBranch = branches.find((b) => b.status === "ACTIVE");
    if (activeBranch) setBranchId(String(activeBranch.id));
  }, [branchId, isAdmin, ownBranch, branches]);

  const selectedProduct = products.find((p) => String(p.id) === productId) ?? null;
  const quantity = Number(quantityRaw);
  const cost = Number(costRaw);
  const isManual = costSource === "MANUAL";
  const hasNumbers = quantityRaw.trim() !== "" && costRaw.trim() !== "";
  const unitCost = isManual && hasNumbers ? computeUnitActualCost(cost, quantity) : 0;
  const refCost = selectedProduct?.unit_ref_cost_vnd ?? DEFAULT_REF_COST_VND;
  const previewExpires = selectedProduct && cookedDate
    ? addDaysToYmd(cookedDate, selectedProduct.shelf_life_days) : null;

  function resetForm() {
    setPendingPayload(null);
    if (isAdmin) {
      const activeBranch = branches.find((b) => b.status === "ACTIVE");
      if (activeBranch) setBranchId(String(activeBranch.id));
    }
    setProductId(products[0] ? String(products[0].id) : "");
    setCookedDate(formatTodayVnYmd());
    setQuantityRaw("");
    setCostRaw("");
    setCostSource("MANUAL");
    setFundingSource("BRANCH_FUND");
    setPurchaseNote("");
    setFieldErrors({});
    setGeneralError(null);
    setSuccessMessage(null);
    recipeState.resetPreview();
  }

  async function submitPayload(payload: CreateBatchPayload) {
    setSubmitting(true);
    setGeneralError(null);
    try {
      const created = await onSubmit(payload);
      setSuccessMessage(
        `Đã tạo lô ${created.batch_code} · ${created.initial_quantity} hộp · giá vốn ${created.unit_actual_cost_vnd.toLocaleString("vi-VN")} đ/hộp.`,
      );
      setFieldErrors({});
      setQuantityRaw("");
      setCostRaw("");
      setPurchaseNote("");
      setPendingPayload(null);
      recipeState.resetPreview();
    } catch (err) {
      const mapped = mapApiError(err);
      setFieldErrors(mapped.fieldErrors);
      setGeneralError(mapped.general);
      setPendingPayload(null);
    } finally {
      setSubmitting(false);
    }
  }

  function buildPayload(): CreateBatchPayload {
    const base: CreateBatchPayload = {
      product_id: Number(productId),
      cooked_date: cookedDate,
      initial_quantity: quantity,
      ingredient_cost_source: costSource,
      purchase_note: purchaseNote.trim() === "" ? null : purchaseNote.trim(),
    };
    if (isAdmin || !ownBranch) base.branch_id = Number(branchId);
    if (costSource === "RECIPE") {
      const usage = recipeState.buildIngredientUsage();
      if (usage) base.ingredient_usage = usage;
      return base;
    }
    return { ...base, ingredient_cost_vnd: cost, funding_source: fundingSource };
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSuccessMessage(null);
    const errors = validateBatchForm({
      branchId, productId, cookedDate, quantityRaw, costRaw, costSource,
    });
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setGeneralError({ code: "VAL-001", message: VALIDATION_MESSAGE });
      return;
    }
    const payload = buildPayload();
    setFieldErrors({});
    setGeneralError(null);
    if (isManual && quantity > 0 && cost > 0 && isAbnormalUnitCost(unitCost, refCost)) {
      setPendingPayload(payload);
      return;
    }
    void submitPayload(payload);
  }

  const recipePreviewNote = !isManual && recipeState.preview
    ? `Dự kiến: Hạn dùng ${previewExpires ? formatYmdVn(previewExpires) : "—"} · Giá vốn tính theo lô FIFO thực xuất`
    : null;

  return (
    <section
      className="ncg-card flex flex-col"
      style={{ padding: "var(--space-xl)", gap: "var(--space-lg)" }}
      aria-labelledby="batch-form-title"
    >
      <div>
        <h2
          id="batch-form-title"
          className="font-semibold"
          style={{ color: "var(--color-text)", fontSize: "var(--text-heading-sm)" }}
        >
          Ghi nhận mẻ nấu mới
        </h2>
        <p style={{ color: "var(--color-text-muted)", fontSize: "var(--text-body)" }}>
          Chọn nhập tay tổng tiền nguyên liệu hoặc lấy theo định mức kho (trừ FIFO từng lô).
        </p>
      </div>

      <form noValidate onSubmit={handleSubmit} className="flex flex-col" style={{ gap: "var(--space-lg)" }}>
        <BatchFormFields
          isAdmin={isAdmin}
          ownBranch={ownBranch}
          branches={branches}
          products={products}
          branchId={branchId}
          productId={productId}
          cookedDate={cookedDate}
          quantityRaw={quantityRaw}
          costSource={costSource}
          costRaw={costRaw}
          fundingSource={fundingSource}
          purchaseNote={purchaseNote}
          fieldErrors={fieldErrors}
          submitting={submitting}
          maxCookedDate={formatTodayVnYmd()}
          preview={recipeState.preview}
          previewLoading={recipeState.previewLoading}
          previewError={recipeState.previewError}
          recipeQuantities={recipeState.quantities}
          onBranchChange={setBranchId}
          onProductChange={setProductId}
          onCookedDateChange={setCookedDate}
          onQuantityChange={setQuantityRaw}
          onCostSourceChange={setCostSource}
          onCostChange={setCostRaw}
          onFundingSourceChange={setFundingSource}
          onPurchaseNoteChange={setPurchaseNote}
          onRecipeQuantityChange={(id, value) => void recipeState.updateLineQuantity(id, value)}
        />

        {cookedDate && previewExpires && (
          <p id="batch-preview" className="ncg-num" style={{ color: "var(--color-text)", fontSize: "var(--text-body)" }}>
            {isManual && hasNumbers ? (
              <>
                Dự kiến: Hạn dùng {formatYmdVn(previewExpires)} · Giá vốn thực tế: <MoneyText amountVnd={unitCost} />
                {selectedProduct?.unit_ref_cost_vnd != null && (
                  <> (định mức: <MoneyText amountVnd={refCost} />)</>
                )}
              </>
            ) : (
              recipePreviewNote
            )}
          </p>
        )}

        {generalError && <Alert variant="error" code={generalError.code} message={generalError.message} />}
        {successMessage && <Alert variant="success" message={successMessage} />}

        <div className="flex flex-wrap" style={{ gap: "var(--space-md)" }}>
          <Button type="submit" variant="primary" loading={submitting} loadingText="Đang lưu...">
            Lưu mẻ nấu &amp; Nhập tủ
          </Button>
          <Button type="button" variant="secondary" disabled={submitting} onClick={resetForm}>
            Làm mới form
          </Button>
        </div>
      </form>

      <ConfirmDialog
        open={Boolean(pendingPayload)}
        title="Cảnh báo chi phí nguyên liệu bất thường"
        description={`Giá vốn thực tế ${unitCost.toLocaleString("vi-VN")} đ/hộp lệch nhiều so với định mức ${refCost.toLocaleString("vi-VN")} đ/hộp. Anh/chị kiểm tra lại số hộp và số tiền trước khi ghi mẻ.`}
        confirmLabel="Vẫn lưu mẻ nấu"
        reasonLabel="Ghi chú bổ sung cho mẻ nấu (tùy chọn)"
        loading={submitting}
        onCancel={() => setPendingPayload(null)}
        onConfirm={(reason) => {
          if (!pendingPayload) return;
          void submitPayload({
            ...pendingPayload,
            purchase_note: mergePurchaseNote(pendingPayload.purchase_note, reason),
          });
        }}
      />
    </section>
  );
}

export default BatchFormCard;
