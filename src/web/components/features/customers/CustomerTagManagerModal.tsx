"use client";

import { useState } from "react";
import type { CustomerTagItem } from "@/api/customer-tags";
import { CustomerTagCreateForm } from "@/components/features/customers/CustomerTagCreateForm";
import { CustomerTagRow } from "@/components/features/customers/CustomerTagRow";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { StateView } from "@/components/ui/StateView";
import type { MappedApiError, UiActionError } from "@/lib/api-error";

export interface CustomerTagManagerModalProps {
  open: boolean; tags: CustomerTagItem[]; loading: boolean; error: UiActionError | null; submitting: boolean;
  onRetry: () => void; onClose: () => void;
  onCreate: (name: string) => Promise<{ ok: boolean; error?: MappedApiError }>;
  onUpdate: (id: number, payload: { name?: string; is_active?: boolean }) => Promise<{ ok: boolean; error?: MappedApiError; updatedCount?: number }>;
}

export function CustomerTagManagerModal({ open, tags, loading, error, submitting, onRetry, onCreate, onUpdate, onClose }: CustomerTagManagerModalProps) {
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<MappedApiError | null>(null);
  if (!open) return null;
  async function handleCreate(name: string) {
    setActionError(null); setNotice(null);
    const res = await onCreate(name);
    if (!res.ok) { if (res.error) setActionError(res.error); return false; }
    setNotice("Đã thêm nhãn mới."); return true;
  }
  async function handleUpdate(id: number, payload: { name?: string; is_active?: boolean }) {
    setActionError(null); setNotice(null);
    const res = await onUpdate(id, payload);
    if (!res.ok) { if (res.error) setActionError(res.error); return false; }
    setNotice(payload.name !== undefined ? `Đã đổi tên nhãn (${res.updatedCount ?? 0} khách cập nhật).` : "Đã cập nhật trạng thái nhãn.");
    return true;
  }
  return (
    <div role="dialog" aria-modal="true" aria-label="Quản lý danh mục nhãn" className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: "rgba(0, 0, 0, 0.45)" }} onClick={onClose}>
      <div className="ncg-card flex max-h-[90vh] w-full max-w-xl flex-col overflow-y-auto" style={{ padding: "var(--space-xl)", gap: "var(--space-md)" }} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h2 className="font-semibold" style={{ fontSize: "var(--text-heading-sm)" }}>Quản lý danh mục nhãn</h2>
          <Button variant="secondary" size="sm" onClick={onClose}>Đóng</Button>
        </div>
        {notice && <Alert variant="success" message={notice} />}
        {actionError && <Alert variant="error" code={actionError.general.code} message={actionError.general.message} />}
        <CustomerTagCreateForm submitting={submitting} onSubmit={handleCreate} />
        <StateView isLoading={loading} error={error} isEmpty={tags.length === 0} onRetry={onRetry}
          emptyTitle="Chưa có nhãn nào" emptyDescription="Bấm '+ Thêm nhãn' để tạo nhãn dùng chung đầu tiên.">
          <div className="flex flex-col">
            {tags.map((tag) => <CustomerTagRow key={tag.id} tag={tag} submitting={submitting} onRename={(id, name) => handleUpdate(id, { name })} onToggleActive={(id, active) => handleUpdate(id, { is_active: active })} />)}
          </div>
        </StateView>
      </div>
    </div>
  );
}

export default CustomerTagManagerModal;
