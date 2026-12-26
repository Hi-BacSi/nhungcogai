"use client";

import { useState } from "react";

import type { CreateRecipeInput, RecipeItem, UpdateRecipeInput } from "@/api/recipes";
import { RecipeFormModal } from "@/components/features/recipes/RecipeFormModal";
import { RecipeTable } from "@/components/features/recipes/RecipeTable";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Pagination } from "@/components/ui/Pagination";
import { Select } from "@/components/ui/Select";
import { StateView } from "@/components/ui/StateView";
import { useRecipes, useRecipeActionRunner } from "@/hooks/use-recipes";

/**
 * SCR-20: Định mức công thức theo chi nhánh (`/dinh-muc-cong-thuc`, UC-39).
 * Đủ 4 UI states qua `StateView`, đọc phân trang từ `meta`; chỉ ADMIN được tạo/sửa.
 */
export default function RecipesPage() {
  const state = useRecipes();
  const {
    me, products, ingredients, recipes, meta, loading, error, initError,
    params, setParams, canEdit, canView, refetch, reloadReference,
  } = state;
  const { submitting, runAction } = useRecipeActionRunner();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<RecipeItem | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const isBranchLocked = !me?.roles.some((r) => r.scope_type === "GLOBAL");

  async function handleSubmit(payload: {
    id?: number;
    data: CreateRecipeInput | UpdateRecipeInput;
  }): Promise<{ ok: true; data: unknown } | { ok: false; error: { code: string | null; message: string } }> {
    const outcome = payload.id
      ? await runAction(() => import("@/api/recipes").then((m) => m.updateRecipe(payload.id!, payload.data as UpdateRecipeInput)))
      : await runAction(() => import("@/api/recipes").then((m) => m.createRecipe(payload.data as CreateRecipeInput)));
    if (outcome.ok) await refetch();
    return outcome;
  }

  function openCreate() {
    setEditing(null);
    setModalOpen(true);
  }

  function openEdit(recipe: RecipeItem) {
    setEditing(recipe);
    setModalOpen(true);
  }

  return (
    <div className="flex flex-col" style={{ gap: "var(--space-xl)" }}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-semibold" style={{ color: "var(--color-text)", fontSize: "var(--text-heading-page)" }}>
            Định mức công thức
          </h1>
          <p style={{ color: "var(--color-text-muted)", fontSize: "var(--text-body)" }}>
            Khai báo định mức tiêu hao nguyên liệu cho 1 mẻ chuẩn theo chi nhánh và sản phẩm.
          </p>
        </div>
        {me && canEdit && (
          <Button variant="primary" onClick={openCreate}>+ Tạo định mức</Button>
        )}
      </div>

      {initError && (
        <Alert variant="error" code={initError.code} message={initError.message} onRetry={() => void reloadReference()} />
      )}
      {me && !canView && (
        <Alert variant="error" code="AUTH-002" message="Không đủ quyền theo chức vụ và phạm vi chi nhánh." />
      )}
      {me && canView && !canEdit && (
        <Alert variant="info" message="Chỉ Chủ shop (Admin) được tạo/sửa định mức; tài khoản của bạn chỉ được xem định mức thuộc chi nhánh được gán." />
      )}
      {notice && <Alert variant="success" message={notice} />}

      <div className="flex flex-wrap items-end gap-3">
        {!isBranchLocked && (
          <Select
            id="flt-recipe-branch"
            label="Chi nhánh"
            value={params.branch_id}
            containerClassName="w-44"
            onChange={(e) => setParams({ branch_id: e.target.value, page: 1 })}
          >
            <option value="">Tất cả chi nhánh</option>
            {(me?.allowed_branches ?? []).map((b) => (
              <option key={b.id} value={String(b.id)}>{b.name}</option>
            ))}
          </Select>
        )}
        <Select
          id="flt-recipe-product"
          label="Sản phẩm"
          value={params.product_id}
          containerClassName="w-56"
          onChange={(e) => setParams({ product_id: e.target.value, page: 1 })}
        >
          <option value="">Tất cả sản phẩm</option>
          {products.map((p) => (
            <option key={p.id} value={String(p.id)}>{p.name}</option>
          ))}
        </Select>
        <Button variant="secondary" onClick={() => void refetch()}>Tải lại</Button>
      </div>

      <StateView
        isLoading={loading}
        error={error}
        isEmpty={!loading && !error && recipes.length === 0}
        onRetry={() => void refetch()}
        emptyTitle="Chưa có định mức nào cho chi nhánh này"
        emptyDescription={canEdit ? "Bấm + Tạo định mức để khai báo công thức mẻ chuẩn đầu tiên." : "Chưa có định mức để hiển thị cho phạm vi chi nhánh của bạn."}
        emptyActionLabel={canEdit ? "+ Tạo định mức" : undefined}
        onEmptyAction={canEdit ? openCreate : undefined}
      >
        <div className="flex flex-col" style={{ gap: "var(--space-lg)" }}>
          <RecipeTable recipes={recipes} canEdit={canEdit} onEdit={openEdit} />
          <Pagination meta={meta} disabled={loading} onPageChange={(page) => setParams({ page })} />
        </div>
      </StateView>

      {modalOpen && me && (
        <RecipeFormModal
          branches={me.allowed_branches}
          products={products}
          ingredients={ingredients}
          editing={editing}
          submitting={submitting}
          onClose={() => setModalOpen(false)}
          onSubmit={handleSubmit}
          onSuccess={() => {
            setModalOpen(false);
            setNotice(editing ? "Đã cập nhật định mức công thức." : "Đã tạo định mức công thức.");
          }}
        />
      )}
    </div>
  );
}
