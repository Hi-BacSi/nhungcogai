"use client";

import { useEffect, useMemo } from "react";

import type { CareOutcomeCode } from "@/api/care-reminders";
import {
  CARE_OUTCOME_OPTIONS,
  TASTE_REASON_PRESETS,
  getDefaultFollowUpDateVn,
} from "@/components/features/care-reminders/care-reminder-utils";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";

export interface CareOutcomeFormValues {
  outcomeCode: CareOutcomeCode | "";
  tasteReasonPreset: string;
  tasteReasonOther: string;
  nextFollowUpDate: string;
  note: string;
}

export interface CareOutcomeFormProps {
  values: CareOutcomeFormValues;
  onChange: (patch: Partial<CareOutcomeFormValues>) => void;
  fieldErrors: Record<string, string>;
  error: { code: string | null; message: string } | null;
  submitting: boolean;
  onSubmit: () => void;
  onCancel?: () => void;
}

/** Giá trị khởi tạo form (ngày gợi ý tính theo giờ Việt Nam). */
export function createInitialCareOutcomeValues(): CareOutcomeFormValues {
  return {
    outcomeCode: "",
    tasteReasonPreset: "chua quá",
    tasteReasonOther: "",
    nextFollowUpDate: getDefaultFollowUpDateVn(2),
    note: "",
  };
}

/** Lý do khẩu vị thực tế gửi lên API (`""` khi chọn `Lý do khác` mà chưa nhập). */
export function resolveTasteReason(values: CareOutcomeFormValues): string {
  if (values.tasteReasonPreset === "__OTHER__") return values.tasteReasonOther.trim();
  return values.tasteReasonPreset;
}

/**
 * Form chọn 1 trong 4 kết quả chăm sóc khách hàng (UC-26, `SCR-15`).
 */
export function CareOutcomeForm({
  values,
  onChange,
  fieldErrors,
  error,
  submitting,
  onSubmit,
  onCancel,
}: CareOutcomeFormProps) {
  const isStillHasStock = values.outcomeCode === "STILL_HAS_STOCK";
  const isUnreachable = values.outcomeCode === "UNREACHABLE";
  const isTasteMismatch = values.outcomeCode === "TASTE_MISMATCH";

  useEffect(() => {
    if (isStillHasStock) onChange({ nextFollowUpDate: getDefaultFollowUpDateVn(2) });
    if (isUnreachable) onChange({ nextFollowUpDate: getDefaultFollowUpDateVn(1) });
  }, [values.outcomeCode]);

  const dateLabel = useMemo(
    () => (isUnreachable ? "Ngày gọi lại (mặc định hôm sau)" : "Ngày gọi lại *"),
    [isUnreachable],
  );

  return (
    <form
      className="flex flex-col"
      style={{ gap: "var(--space-lg)" }}
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
    >
      <fieldset className="flex flex-col" style={{ gap: "var(--space-sm)" }}>
        <legend className="font-semibold" style={{ fontSize: "var(--text-body)" }}>
          Kết quả chăm sóc *
        </legend>
        {CARE_OUTCOME_OPTIONS.map((opt) => (
          <label
            key={opt.value}
            className="flex items-start gap-2 rounded-md"
            style={{
              border: `1px solid ${values.outcomeCode === opt.value ? "var(--color-primary)" : "var(--color-border)"}`,
              padding: "var(--space-md)",
              minHeight: "44px",
              cursor: "pointer",
            }}
          >
            <input
              type="radio"
              name="care-outcome"
              value={opt.value}
              checked={values.outcomeCode === opt.value}
              onChange={() => onChange({ outcomeCode: opt.value })}
              className="mt-1"
            />
            <span className="flex flex-col">
              <span className="font-medium" style={{ fontSize: "var(--text-body)" }}>
                {opt.label}
              </span>
              <span style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}>
                {opt.description}
              </span>
            </span>
          </label>
        ))}
        {fieldErrors.outcome_code && (
          <p role="alert" style={{ color: "var(--color-error)", fontSize: "var(--text-caption)" }}>
            {fieldErrors.outcome_code}
          </p>
        )}
      </fieldset>

      {(isStillHasStock || isUnreachable) && (
        <Input
          id="care-next-follow-up"
          label={dateLabel}
          type="date"
          value={values.nextFollowUpDate}
          onChange={(e) => onChange({ nextFollowUpDate: e.target.value })}
          error={fieldErrors.next_follow_up_date ?? null}
        />
      )}

      {isTasteMismatch && (
        <>
          <Select
            id="care-taste-preset"
            label="Lý do không hợp khẩu vị *"
            value={values.tasteReasonPreset}
            onChange={(e) => onChange({ tasteReasonPreset: e.target.value })}
          >
            {TASTE_REASON_PRESETS.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </Select>
          {values.tasteReasonPreset === "__OTHER__" && (
            <Input
              id="care-taste-other"
              label="Lý do cụ thể *"
              maxLength={200}
              value={values.tasteReasonOther}
              onChange={(e) => onChange({ tasteReasonOther: e.target.value })}
              error={fieldErrors.taste_reason ?? null}
            />
          )}
          {values.tasteReasonPreset !== "__OTHER__" && fieldErrors.taste_reason && (
            <p role="alert" style={{ color: "var(--color-error)", fontSize: "var(--text-caption)" }}>
              {fieldErrors.taste_reason}
            </p>
          )}
        </>
      )}

      <Input
        id="care-outcome-note"
        label="Ghi chú phản hồi của khách"
        maxLength={500}
        placeholder="Ví dụ: khách hẹn cuối tuần giao, dặn gọi sau 17h..."
        value={values.note}
        onChange={(e) => onChange({ note: e.target.value })}
        error={fieldErrors.note ?? null}
      />

      {error && <Alert variant="error" code={error.code} message={error.message} />}

      <div className="flex flex-wrap justify-end gap-2">
        {onCancel && (
          <Button type="button" variant="secondary" onClick={onCancel} disabled={submitting}>
            Hủy
          </Button>
        )}
        <Button type="submit" variant="primary" loading={submitting} loadingText="Đang lưu...">
          Lưu kết quả chăm sóc
        </Button>
      </div>
    </form>
  );
}

export default CareOutcomeForm;