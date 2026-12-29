"use client";

import { useState } from "react";

import { Button } from "@/components/ui/Button";

export interface CustomerTagCreateFormProps {
  submitting: boolean;
  onSubmit: (name: string) => Promise<boolean>;
}

export function CustomerTagCreateForm({ submitting, onSubmit }: CustomerTagCreateFormProps) {
  const [name, setName] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    const ok = await onSubmit(name);
    if (ok) setName("");
  }

  return (
    <form className="flex flex-wrap items-center gap-2" onSubmit={(e) => void handleSubmit(e)}>
      <input
        id="customer-tag-new-name"
        aria-label="Tên nhãn mới"
        placeholder="Nhập tên nhãn mới..."
        value={name}
        onChange={(e) => setName(e.target.value)}
        disabled={submitting}
        style={{ flex: 1, minWidth: "200px", minHeight: "44px", border: "1px solid var(--color-border)", borderRadius: "var(--radius-control)", padding: "0 12px" }}
      />
      <Button type="submit" variant="primary" loading={submitting} loadingText="Đang lưu...">
        + Thêm nhãn
      </Button>
    </form>
  );
}

export default CustomerTagCreateForm;
