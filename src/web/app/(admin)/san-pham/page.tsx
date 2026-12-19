"use client";

import { useEffect, useMemo, useState } from "react";

import { getMe, type MeResponse } from "@/api/auth";
import type {
  CreateComboPayload,
  CreateProductPayload,
  ProductComboItem,
  ProductComboRow,
  ProductItem,
  ProductStatus,
  UpdateComboPayload,
  UpdateProductPayload,
} from "@/api/products";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Pagination } from "@/components/ui/Pagination";
import { StateView } from "@/components/ui/StateView";
import { ComboFormModal } from "@/components/features/products/ComboFormModal";
import { ComboTable } from "@/components/features/products/ComboTable";
import { ProductFilterBar } from "@/components/features/products/ProductFilterBar";
import { ProductFormModal } from "@/components/features/products/ProductFormModal";
import { ProductTable } from "@/components/features/products/ProductTable";
import { mapProductApiError, type UiActionError } from "@/components/features/products/product-error";
import { useProducts } from "@/hooks/use-products";

/**
 * SCR-02: Danh mục Sản phẩm & Combo (`/san-pham`, UC-02).
 * - Đủ 4 UI states qua `StateView`.
 * - Ẩn cột Giá vốn & mọi nút thao tác với `SALE_CSKH`.
 */
export default function ProductsPage() {
  const [me, setMe] = useState<MeResponse | null>(null);
  const [draftQ, setDraftQ] = useState("");
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductItem | null>(null);
  const [comboModalOpen, setComboModalOpen] = useState(false);
  const [editingCombo, setEditingCombo] = useState<ProductComboItem | null>(null);
  const [comboDefaultProductId, setComboDefaultProductId] = useState<
    number | string | null
  >(null);
  const [actionError, setActionError] = useState<UiActionError | null>(null);

  const {
    items,
    meta,
    loading,
    error,
    params,
    setParams,
    refetch,
    saveProduct,
    toggleProductStatus,
    saveCombo,
  } = useProducts({ page: 1, limit: 20 });

  useEffect(() => {
    let active = true;
    getMe({ skipUnauthorizedRedirect: true })
      .then((res) => {
        if (active) setMe(res);
      })
      .catch(() => {
        // Lỗi 401 do apiRequest tự chuyển về /login.
      });
    return () => {
      active = false;
    };
  }, []);

  const roleCodes = useMemo(
    () => new Set((me?.roles ?? []).map((r) => r.role_code)),
    [me],
  );
  const isAdmin = roleCodes.has("ADMIN");
  const canViewCost = isAdmin || roleCodes.has("ACCOUNTANT");

  const allCombos = useMemo<ProductComboRow[]>(
    () =>
      items.flatMap((product) =>
        (product.combos ?? []).map((combo) => ({
          ...combo,
          product_name: product.name,
        })),
      ),
    [items],
  );

  function openCreateProduct() {
    setActionError(null);
    setEditingProduct(null);
    setProductModalOpen(true);
  }

  function openEditProduct(product: ProductItem) {
    setActionError(null);
    setEditingProduct(product);
    setProductModalOpen(true);
  }

  function openCreateCombo() {
    setActionError(null);
    setEditingCombo(null);
    setComboDefaultProductId(items[0]?.id ?? null);
    setComboModalOpen(true);
  }

  function openEditCombo(combo: ProductComboRow) {
    setActionError(null);
    setEditingCombo(combo);
    setComboDefaultProductId(combo.product_id);
    setComboModalOpen(true);
  }


  return (
    <div className="flex flex-col" style={{ gap: "var(--space-xl)" }}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1
            className="font-semibold"
            style={{ color: "var(--color-text)", fontSize: "var(--text-heading-page)" }}
          >
            Danh mục Sản phẩm &amp; Combo
          </h1>
          <p style={{ color: "var(--color-text-muted)", fontSize: "var(--text-body)" }}>
            Quản lý sản phẩm, giá bán, giá vốn tham chiếu và cấu hình combo.
          </p>
        </div>
        {isAdmin && (
          <Button type="button" variant="primary" onClick={openCreateProduct}>
            + Thêm sản phẩm
          </Button>
        )}
      </div>

      <section
        className="ncg-card flex flex-col"
        style={{ padding: "var(--space-xl)", gap: "var(--space-lg)" }}
      >
        <ProductFilterBar
          draftQ={draftQ}
          onDraftQChange={setDraftQ}
          onApplySearch={() =>
            setParams((prev) => ({ ...prev, q: draftQ.trim(), page: 1 }))
          }
          status={params.status}
          onSelectStatus={(status) =>
            setParams((prev) => ({ ...prev, status, page: 1 }))
          }
        />

        {actionError && (
          <Alert
            variant="error"
            code={actionError.code}
            message={actionError.message}
          />
        )}

        <StateView
          isLoading={loading}
          error={error}
          isEmpty={!loading && !error && items.length === 0}
          onRetry={() => void refetch()}
          emptyTitle="Chưa có sản phẩm nào"
          emptyDescription="Thêm sản phẩm đầu tiên để bắt đầu quản lý danh mục và cấu hình combo."
          emptyActionLabel={isAdmin ? "+ Thêm sản phẩm" : undefined}
          onEmptyAction={isAdmin ? openCreateProduct : undefined}
        >
          <div className="flex flex-col" style={{ gap: "var(--space-xl)" }}>
            <div className="flex flex-col" style={{ gap: "var(--space-md)" }}>
              <h2
                className="font-semibold"
                style={{
                  color: "var(--color-text)",
                  fontSize: "var(--text-heading-sm)",
                }}
              >
                Sản phẩm
              </h2>
              <ProductTable
                products={items}
                canViewCost={canViewCost}
                isAdmin={isAdmin}
                onEdit={openEditProduct}
                onToggleStatus={(product) => {
                  const nextStatus: ProductStatus =
                    product.status === "ACTIVE" ? "DISCONTINUED" : "ACTIVE";
                  void toggleProductStatus(product.id, nextStatus).catch((err) =>
                    setActionError(mapProductApiError(err).general),
                  );
                }}
              />
            </div>

            <ComboTable
              combos={allCombos}
              isAdmin={isAdmin}
              onAdd={openCreateCombo}
              onEdit={openEditCombo}
            />

            <Pagination
              meta={meta}
              disabled={loading}
              onPageChange={(page) => setParams((prev) => ({ ...prev, page }))}
            />
          </div>
        </StateView>
      </section>

      <ProductFormModal
        open={productModalOpen}
        product={editingProduct}
        onClose={() => setProductModalOpen(false)}
        onSubmit={(payload) => {
          setActionError(null);
          return saveProduct(
            payload as CreateProductPayload | UpdateProductPayload,
            editingProduct ? editingProduct.id : undefined,
          );
        }}
      />

      <ComboFormModal
        open={comboModalOpen}
        combo={editingCombo}
        products={items}
        defaultProductId={comboDefaultProductId}
        onClose={() => setComboModalOpen(false)}
        onSubmit={(payload, productId) => {
          setActionError(null);
          return saveCombo(
            payload as CreateComboPayload | UpdateComboPayload,
            editingCombo ? editingCombo.id : undefined,
            editingCombo ? undefined : productId,
          );
        }}
      />
    </div>
  );
}
