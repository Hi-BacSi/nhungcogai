import type {
  OperatingExpenseCategory,
  OperatingExpenseFundingSource,
  OperatingExpenseItem,
  PaymentChannel,
  UpdateOperatingExpensePayload,
} from "@/api/operating-expenses";
import type { UiActionError } from "@/lib/api-error";

export interface ExpenseEditDraft {
  category: OperatingExpenseCategory;
  expenseDate: string;
  amountInput: string;
  fundingSource: OperatingExpenseFundingSource;
  paymentChannel: PaymentChannel;
  note: string;
}

export function makeExpenseEditDraft(item: OperatingExpenseItem): ExpenseEditDraft {
  return {
    category: item.category,
    expenseDate: String(item.expense_date ?? "").slice(0, 10),
    amountInput: String(item.amount_vnd ?? ""),
    fundingSource: item.funding_source,
    paymentChannel: item.payment_channel,
    note: item.note ?? "",
  };
}

export function validateExpenseEditDraft(
  draft: ExpenseEditDraft,
  todayYmd: string,
): UiActionError | null {
  if (!draft.category) {
    return { code: "VAL-001", message: "Vui lòng chọn danh mục chi phí." };
  }
  if (!draft.expenseDate) {
    return { code: "VAL-001", message: "Vui lòng chọn ngày chi." };
  }
  if (draft.expenseDate > todayYmd) {
    return { code: "VAL-004", message: "Ngày chi không được vượt quá hôm nay." };
  }
  const amount = Number(draft.amountInput);
  if (!Number.isInteger(amount) || amount <= 0) {
    return { code: "VAL-003", message: "Số tiền chi phải là số nguyên lớn hơn 0." };
  }
  return null;
}

export function buildExpenseEditPayload(draft: ExpenseEditDraft): UpdateOperatingExpensePayload {
  const amount = Number(draft.amountInput);
  const noteTrimmed = draft.note.trim();
  return {
    category: draft.category,
    expense_date: draft.expenseDate,
    amount_vnd: amount,
    funding_source: draft.fundingSource,
    payment_channel: draft.paymentChannel,
    note: noteTrimmed.length > 0 ? noteTrimmed : null,
  };
}
