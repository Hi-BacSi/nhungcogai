"use client";

import { useState } from "react";

import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { generateRandomPassword } from "@/components/features/users/user-utils";

export interface PasswordWithActionsProps {
  id: string;
  label: string;
  value: string;
  error?: string | null;
  disabled: boolean;
  requiredMark?: boolean;
  placeholder?: string;
  onChange: (next: string) => void;
}

/** Ô nhập mật khẩu kèm nút Tạo ngẫu nhiên & Sao chép (chốt 2A — UC-33). */
export function PasswordWithActions({
  id,
  label,
  value,
  error = null,
  disabled,
  requiredMark = true,
  placeholder = "Tối thiểu 8 ký tự",
  onChange,
}: PasswordWithActionsProps) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="flex flex-col" style={{ gap: "var(--space-sm)" }}>
      <Input
        id={id}
        label={label}
        requiredMark={requiredMark}
        type="text"
        placeholder={placeholder}
        value={value}
        error={error}
        disabled={disabled}
        autoComplete="new-password"
        onChange={(e) => onChange(e.target.value)}
      />
      <div className="flex flex-wrap" style={{ gap: "var(--space-sm)" }}>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          disabled={disabled}
          onClick={() => onChange(generateRandomPassword(12))}
        >
          Tạo ngẫu nhiên
        </Button>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          disabled={disabled || !value}
          onClick={() => void handleCopy()}
        >
          {copied ? "Đã sao chép" : "Sao chép"}
        </Button>
      </div>
    </div>
  );
}

export default PasswordWithActions;
