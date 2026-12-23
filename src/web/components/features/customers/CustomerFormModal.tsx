"use client";

import { useEffect, useState } from "react";

import type { AuthBranchSummary } from "@/api/auth";
import type {
  AssignableCareOwner,
  CreateCustomerPayload,
  CustomerDirectoryItem,
  SourceChannel,
  UpdateCustomerPayload,
} from "@/api/customers";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import {
  MAX_CUSTOMER_NOTE_LENGTH,
  MAX_CUSTOMER_TAGS,
  PRESET_CUSTOMER_TAGS,
  SOURCE_CHANNEL_OPTIONS,
} from "@/components/features/customers/customer-utils";
import type { MappedApiError, UiActionError } from "@/lib/api-error";

export interface CustomerFormModalProps {
  open: boolean;
  editing: CustomerDirectoryItem | null;
  isAdmin: boolean;
  branches: AuthBranchSummary[];
  careOwners?: AssignableCareOwner[];
  careOwnersError?: UiActionError | null;
  onRetryCareOwners?: () => void;
  submitting: boolean;
  apiError: MappedApiError | null;
  onSubmit: (payload: CreateCustomerPayload | UpdateCustomerPayload) => Promise<boolean>;
  onClose: () => void;
}

function toggleTag(tags: string[], tag: string): string[] {
  if (tags.includes(tag)) return tags.filter((t) => t !== tag);
  if (tags.length >= MAX_CUSTOMER_TAGS) return tags;
  return [...tags, tag];
}

export function CustomerFormModal({
  open,
  editing,
  isAdmin,
  branches,
  careOwners = [],
  careOwnersError = null,
  onRetryCareOwners,
  submitting,
  apiError,
  onSubmit,
  onClose,
}: CustomerFormModalProps) {
  const [phone, setPhone] = useState("");
  const [fullName, setFullName] = useState("");
  const [address, setAddress] = useState("");
  const [branchId, setBranchId] = useState("");
  const [careOwnerId, setCareOwnerId] = useState("");
  const [sourceChannel, setSourceChannel] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [hasPrior, setHasPrior] = useState(false);
  const [openingStamps, setOpeningStamps] = useState("");
  const [openingReason, setOpeningReason] = useState("");
  const [initialDueDate, setInitialDueDate] = useState("");

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setPhone(editing.phone ?? "");
      setFullName(editing.full_name);
      setAddress(editing.default_address ?? "");
      setBranchId(editing.primary_branch_id ? String(editing.primary_branch_id) : "");
      setCareOwnerId(editing.care_owner_user_id ? String(editing.care_owner_user_id) : "");
      setSourceChannel(editing.source_channel ?? "");
      setTags(editing.tags ?? []);
      setNote(editing.note ?? "");
      setHasPrior(Boolean(editing.has_prior_delivery_history));
      setOpeningStamps("");
      setOpeningReason("");
      setInitialDueDate("");
    } else {
      setPhone("");
      setFullName("");
      setAddress("");
      const defaultBranch = branches.find((b) => b.status === "ACTIVE") ?? branches[0];
      setBranchId(defaultBranch ? String(defaultBranch.id) : "");
      setCareOwnerId("");
      setSourceChannel("");
      setTags([]);
      setNote("");
      setHasPrior(false);
      setOpeningStamps("");
      setOpeningReason("");
      setInitialDueDate("");
    }
  }, [open, editing, branches]);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    if (editing) {
      const patch: UpdateCustomerPayload = {
        full_name: fullName.trim(),
        default_address: address.trim() || null,
        source_channel: (sourceChannel || null) as SourceChannel | null,
        tags,
        note: note.trim() || null,
      };
      if (isAdmin) {
        patch.primary_branch_id = branchId ? Number(branchId) : null;
        patch.has_prior_delivery_history = hasPrior;
        if (careOwnerId) {
          patch.care_owner_user_id = Number(careOwnerId);
        }
      }
      const ok = await onSubmit(patch);
      if (ok) onClose();
      return;
    }

    const base: CreateCustomerPayload = {
      phone: phone.trim(),
      full_name: fullName.trim(),
      default_address: address.trim() || null,
      primary_branch_id: branchId ? Number(branchId) : null,
      source_channel: (sourceChannel || null) as SourceChannel | null,
      tags,
      note: note.trim() || null,
    };
    if (isAdmin) {
      base.has_prior_delivery_history = hasPrior;
      if (careOwnerId) {
        base.care_owner_user_id = Number(careOwnerId);
      }
    }
    if (isAdmin && openingStamps !== "") {
      base.opening_loyalty_stamps = Number(openingStamps);
      base.opening_loyalty_reason = openingReason.trim() || null;
    }
    if (initialDueDate) base.initial_care_due_date = initialDueDate;
    const ok = await onSubmit(base);
    if (ok) onClose();
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={editing ? "Cập nhật hồ sơ khách hàng" : "Thêm khách hàng mới"}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: "rgba(0, 0, 0, 0.45)" }}
      onClick={onClose}
    >
      <div
        className="ncg-card flex max-h-[90vh] w-full max-w-2xl flex-col overflow-y-auto"
        style={{ padding: "var(--space-xl)", gap: "var(--space-lg)" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="font-semibold" style={{ fontSize: "var(--text-heading-sm)" }}>
            {editing ? "Cập nhật hồ sơ khách hàng" : "Thêm khách hàng mới"}
          </h2>
          <Button variant="secondary" size="sm" onClick={onClose}>
            Đóng
          </Button>
        </div>

        {apiError && (
          <Alert variant="error" code={apiError.general.code} message={apiError.general.message} />
        )}

        <form className="flex flex-col" style={{ gap: "var(--space-md)" }} onSubmit={handleSubmit}>
          <Input
            id="customer-form-phone"
            label="Số điện thoại"
            requiredMark
            disabled={Boolean(editing)}
            placeholder="Ví dụ: 0908111222"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            error={apiError?.fieldErrors.phone}
          />
          <Input
            id="customer-form-name"
            label="Họ và tên"
            requiredMark
            placeholder="Ví dụ: Chị Lan"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            error={apiError?.fieldErrors.full_name}
          />
          <Input
            id="customer-form-address"
            label="Địa chỉ mặc định"
            placeholder="Số nhà, đường, phường, quận..."
            value={address}
            onChange={(e) => setAddress(e.target.value)}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <Select
              id="customer-form-branch"
              label="Chi nhánh chính"
              value={branchId}
              disabled={!isAdmin && Boolean(editing)}
              onChange={(e) => setBranchId(e.target.value)}
            >
              <option value="">Tự chọn chi nhánh hiện tại</option>
              {branches.map((b) => (
                <option key={String(b.id)} value={String(b.id)}>
                  {b.name}
                </option>
              ))}
            </Select>
            <Select
              id="customer-form-source"
              label="Nguồn khách"
              value={sourceChannel}
              onChange={(e) => setSourceChannel(e.target.value)}
            >
              <option value="">Chưa rõ</option>
              {SOURCE_CHANNEL_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </Select>
          </div>

          {isAdmin && (
            <div className="flex flex-col" style={{ gap: "var(--space-xs)" }}>
              <Select
                id="customer-form-care-owner"
                label="Người phụ trách"
                value={careOwnerId}
                onChange={(e) => setCareOwnerId(e.target.value)}
                error={apiError?.fieldErrors.care_owner_user_id}
              >
                <option value="">
                  {editing ? "Giữ người phụ trách hiện tại" : "Mặc định (tài khoản đang thao tác)"}
                </option>
                {careOwners.map((owner) => (
                  <option key={String(owner.id)} value={String(owner.id)}>
                    {owner.full_name} ({owner.username})
                  </option>
                ))}
              </Select>
              {careOwnersError && (
                <div
                  role="alert"
                  className="flex items-center justify-between gap-2"
                  style={{ color: "var(--color-error)", fontSize: "var(--text-caption)" }}
                >
                  <span>{careOwnersError.message}</span>
                  {onRetryCareOwners && (
                    <button
                      type="button"
                      onClick={onRetryCareOwners}
                      className="underline font-medium"
                      style={{ color: "var(--color-primary)", background: "none", border: "none" }}
                    >
                      Tải lại
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          <fieldset className="flex flex-col" style={{ gap: "var(--space-sm)" }}>
            <legend className="font-medium" style={{ fontSize: "var(--text-body)" }}>
              Nhãn khách (tối đa {MAX_CUSTOMER_TAGS})
            </legend>
            <div className="flex flex-wrap gap-2">
              {PRESET_CUSTOMER_TAGS.map((tag) => {
                const selected = tags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setTags((prev) => toggleTag(prev, tag))}
                    className="rounded-full font-medium"
                    style={{
                      paddingInline: "12px",
                      paddingBlock: "6px",
                      minHeight: "44px",
                      border: `1px solid ${selected ? "var(--color-primary)" : "var(--color-border)"}`,
                      backgroundColor: selected ? "var(--color-primary)" : "var(--color-bg)",
                      color: selected ? "var(--color-bg)" : "var(--color-text)",
                      fontSize: "var(--text-caption)",
                    }}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="flex flex-col" style={{ gap: "var(--space-sm)" }}>
            <label htmlFor="customer-form-note" className="font-medium" style={{ fontSize: "var(--text-body)" }}>
              Ghi chú hồ sơ (tối đa {MAX_CUSTOMER_NOTE_LENGTH} ký tự)
            </label>
            <textarea
              id="customer-form-note"
              rows={3}
              maxLength={MAX_CUSTOMER_NOTE_LENGTH}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ví dụ: Hẻm sâu gọi trước 15 phút, thích ít ngọt..."
              style={{
                borderRadius: "var(--radius-control)",
                border: "1px solid var(--color-border)",
                backgroundColor: "var(--color-bg)",
                color: "var(--color-text)",
                padding: "var(--space-md) var(--space-lg)",
                fontSize: "16px",
                width: "100%",
              }}
            />
          </div>

          {isAdmin && (
            <div
              className="flex flex-col rounded-md"
              style={{
                gap: "var(--space-md)",
                padding: "var(--space-md)",
                border: "1px solid var(--color-border)",
                backgroundColor: "#faf7f2",
              }}
            >
              <label className="flex items-center gap-2" style={{ minHeight: "44px" }}>
                <input
                  type="checkbox"
                  checked={hasPrior}
                  onChange={(e) => setHasPrior(e.target.checked)}
                />
                <span>Khách đã từng mua giao hàng trước đây (không tự cấp Freeship đơn đầu)</span>
              </label>

              {!editing && (
                <>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Select
                      id="customer-form-opening-stamps"
                      label="Khởi tạo số lần tích (0..4)"
                      value={openingStamps}
                      onChange={(e) => setOpeningStamps(e.target.value)}
                    >
                      <option value="">Không khởi tạo (0/5)</option>
                      {[1, 2, 3, 4].map((n) => (
                        <option key={n} value={String(n)}>
                          {n}/5 lần tích
                        </option>
                      ))}
                    </Select>
                    <Input
                      id="customer-form-initial-due"
                      label="Ngày hẹn gọi đầu tiên"
                      type="date"
                      value={initialDueDate}
                      onChange={(e) => setInitialDueDate(e.target.value)}
                    />
                  </div>
                  {openingStamps !== "" && (
                    <Input
                      id="customer-form-opening-reason"
                      label="Lý do khởi tạo số lần tích *"
                      placeholder="Ví dụ: Khách cũ Zalo đã mua 3 lần"
                      value={openingReason}
                      onChange={(e) => setOpeningReason(e.target.value)}
                      error={apiError?.fieldErrors.opening_loyalty_reason}
                    />
                  )}
                </>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={onClose}>
              Hủy
            </Button>
            <Button type="submit" variant="primary" loading={submitting} loadingText="Đang lưu...">
              {editing ? "Lưu thay đổi" : "Tạo khách hàng"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default CustomerFormModal;
