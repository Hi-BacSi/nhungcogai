import type { CashbookDirection, CreateOpeningBalancePayload, PaymentChannel } from "@/api/cashbook";
import { mapApiFieldError, type UiActionError } from "@/lib/api-error";

export interface OpeningBalanceFormState {
  branchId: string;
  paymentChannel: PaymentChannel;
  direction: CashbookDirection;
  amountInput: string;
  occurredAt: string;
  note: string;
}

export type OpeningFieldError = UiActionError & { field?: string };

export function makeInitialOpeningState(branchId: string, todayVn: string): OpeningBalanceFormState {
  return { branchId, paymentChannel: "CASH", direction: "IN", amountInput: "", occurredAt: todayVn, note: "" };
}

export function validateOpening(s: OpeningBalanceFormState, todayVn: string): OpeningFieldError | null {
  const invalidMsg = "Dữ liệu chưa hợp lệ, vui lòng kiểm tra lại các trường được đánh dấu.";
  if (!s.branchId) return { code: "VAL-001", message: invalidMsg, field: "branch_id" };
  const amount = Number(s.amountInput);
  if (!Number.isInteger(amount) || amount <= 0) return { code: "VAL-003", message: "Giá trị số lượng hoặc số tiền phải lớn hơn 0.", field: "amount_vnd" };
  if (amount > 2147483647) return { code: "VAL-001", message: invalidMsg, field: "amount_vnd" };
  if (!s.occurredAt) return { code: "VAL-001", message: invalidMsg, field: "occurred_at" };
  if (s.occurredAt > todayVn) return { code: "VAL-004", message: "Ngày đã chọn không hợp lệ, vui lòng chọn lại mốc thời gian phù hợp.", field: "occurred_at" };
  if (!s.note.trim()) return { code: "BIZ-010", message: "Vui lòng nhập lý do để lưu vào nhật ký đối chiếu.", field: "note" };
  return null;
}

export function buildOpeningPayload(form: OpeningBalanceFormState): CreateOpeningBalancePayload {
  return {
    branch_id: Number(form.branchId),
    payment_channel: form.paymentChannel,
    direction: form.direction,
    amount_vnd: Number(form.amountInput),
    occurred_at: form.occurredAt,
    note: form.note.trim(),
  };
}

export function openingSuccessMessage(outOfRange: boolean): string {
  return outOfRange
    ? "Đã ghi nhận số dư đầu kỳ. Lưu ý: ngày ghi nhận nằm ngoài khoảng Từ ngày – Đến ngày đang xem (số dư tổng đã cập nhật; đổi khoảng lọc để xem dòng trong bảng)."
    : "Đã ghi nhận số dư đầu kỳ / bù trừ sổ quỹ thành công.";
}

export async function runOpeningSubmit({
  form, todayVn, defaultBranchId, onSubmit, onSuccess, setForm, setErr,
}: {
  form: OpeningBalanceFormState;
  todayVn: string;
  defaultBranchId: string;
  onSubmit: (payload: CreateOpeningBalancePayload) => Promise<{ outOfRange: boolean } | null>;
  onSuccess: (message: string) => void;
  setForm: (s: OpeningBalanceFormState) => void;
  setErr: (e: OpeningFieldError | null) => void;
}): Promise<boolean> {
  setErr(null);
  const invalid = validateOpening(form, todayVn);
  if (invalid) { setErr(invalid); return false; }
  try {
    const res = await onSubmit(buildOpeningPayload(form));
    if (!res) return false;
    onSuccess(openingSuccessMessage(res.outOfRange));
    setForm(makeInitialOpeningState(defaultBranchId, todayVn));
    return true;
  } catch (e2) {
    const m = mapApiFieldError(e2);
    setErr({ code: m.general.code, message: m.general.message, field: m.field });
    return false;
  }
}
