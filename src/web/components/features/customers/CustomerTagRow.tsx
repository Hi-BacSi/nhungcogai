"use client";

import { useState } from "react";

import type { CustomerTagItem } from "@/api/customer-tags";
import { Button } from "@/components/ui/Button";

export interface CustomerTagRowProps {
  tag: CustomerTagItem;
  submitting: boolean;
  onRename: (id: number, name: string) => Promise<boolean>;
  onToggleActive: (id: number, nextActive: boolean) => Promise<boolean>;
}

export function CustomerTagRow({ tag, submitting, onRename, onToggleActive }: CustomerTagRowProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(tag.name);

  async function saveRename() {
    const ok = await onRename(tag.id, draft);
    if (ok) setEditing(false);
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 py-2" style={{ borderBottom: "1px solid var(--color-border)" }}>
      <div className="flex flex-1 items-center gap-2">
        {editing ? (
          <input aria-label={`Sửa tên nhãn ${tag.name}`} value={draft} onChange={(e) => setDraft(e.target.value)}
            disabled={submitting} style={{ border: "1px solid var(--color-border)", borderRadius: "6px", padding: "4px 8px" }} />
        ) : (
          <span className="font-medium">{tag.name}</span>
        )}
        <span style={{ fontSize: "var(--text-caption)", color: tag.is_active ? "var(--color-success)" : "var(--color-text-muted)" }}>
          {tag.is_active ? "Đang dùng" : "Ngưng dùng"}
        </span>
      </div>
      <div className="flex items-center gap-2">
        {editing ? (
          <>
            <Button size="sm" variant="primary" disabled={submitting} onClick={() => void saveRename()}>Lưu</Button>
            <Button size="sm" variant="secondary" disabled={submitting} onClick={() => { setEditing(false); setDraft(tag.name); }}>Hủy</Button>
          </>
        ) : (
          <>
            <Button size="sm" variant="secondary" disabled={submitting} onClick={() => { setDraft(tag.name); setEditing(true); }}>Sửa</Button>
            <Button size="sm" variant="secondary" disabled={submitting} onClick={() => void onToggleActive(tag.id, !tag.is_active)}>
              {tag.is_active ? "Ngưng dùng" : "Kích hoạt lại"}
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

export default CustomerTagRow;
