"use client";

import { useState } from "react";

import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

export interface CareNoteFormProps {
  submitting: boolean;
  error: { code: string | null; message: string } | null;
  fieldError?: string | null;
  onSubmit: (note: string) => Promise<boolean> | boolean;
}

/**
 * Form thêm ghi chú bổ sung cho khách (dùng khi nhắc đã đóng `E5` hoặc khách `Tạm dừng nhắc` `E4`).
 * Ô nhập chỉ được xóa trắng khi `onSubmit` báo lưu thành công (`true`).
 */
export function CareNoteForm({ submitting, error, fieldError = null, onSubmit }: CareNoteFormProps) {
  const [note, setNote] = useState("");

  return (
    <form
      className="flex flex-col"
      style={{ gap: "var(--space-md)" }}
      onSubmit={async (e) => {
        e.preventDefault();
        const ok = await onSubmit(note.trim());
        if (ok) setNote("");
      }}
    >
      <Input
        id="care-note-input"
        label="Ghi chú bổ sung *"
        maxLength={500}
        placeholder="Ví dụ: khách dặn gọi lại sau Tết, đổi địa chỉ giao..."
        value={note}
        onChange={(e) => setNote(e.target.value)}
        error={fieldError}
      />
      {error && <Alert variant="error" code={error.code} message={error.message} />}
      <div className="flex justify-end">
        <Button type="submit" variant="primary" loading={submitting} loadingText="Đang lưu...">
          Lưu ghi chú
        </Button>
      </div>
    </form>
  );
}

export default CareNoteForm;