/**
 * Template Form Component — Đặt tại `src/web/components/features/<domain>/<Domain>Form.tsx`
 * Quy ước:
 *  - Dùng path alias `@/` cho mọi import (`@/components/ui/*`, `@/hooks/*`, `@/api/*`).
 *  - Giữ component/hàm <= 60 dòng bằng cách tách section/helper khi form nhiều trường.
 */

"use client";

import { useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

export function DomainForm({ onSubmit }: { onSubmit: (data: { name: string }) => Promise<void> }) {
  const [name, setName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit({ name });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Có lỗi xảy ra.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
      {error ? <Alert variant="error" message={error} /> : null}
      <Input label="Tên" value={name} onChange={(e) => setName(e.target.value)} required />
      <Button type="submit" disabled={submitting}>
        {submitting ? "Đang lưu..." : "Lưu"}
      </Button>
    </form>
  );
}
