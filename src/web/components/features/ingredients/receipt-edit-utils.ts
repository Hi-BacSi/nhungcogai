import type {
  FundingSource, IngredientReceiptItem, PaymentChannel, UpdateReceiptInput,
} from "@/api/ingredients";
import type { UiActionError } from "@/lib/api-error";

export const INT4_MAX = 2147483647;
const SIXTY_MINUTES_MS = 60 * 60 * 1000;

export interface ReceiptEditState {
  isExpired: boolean;
  usedQty: number;
  isUsed: boolean;
  canDelete: boolean;
  canEditCore: boolean;
}

export function getReceiptEditState(receipt: IngredientReceiptItem): ReceiptEditState {
  const isExpired =
    typeof receipt.is_within_edit_window === "boolean"
      ? !receipt.is_within_edit_window
      : Boolean(receipt.created_at) &&
        Date.now() - Date.parse(receipt.created_at as string) > SIXTY_MINUTES_MS;
  const usedQty = Math.max(
    0,
    Math.round((Number(receipt.quantity_received) - Number(receipt.remaining_quantity)) * 1000) / 1000,
  );
  return {
    isExpired,
    usedQty,
    isUsed: usedQty > 0,
    canDelete: !isExpired && usedQty === 0,
    canEditCore: !isExpired,
  };
}

export interface ReceiptEditDraft {
  ingredientId: string;
  receivedDate: string;
  quantity: string;
  unitCost: string;
  fundingSource: FundingSource;
  paymentChannel: PaymentChannel;
  note: string;
}

export function makeReceiptEditDraft(receipt: IngredientReceiptItem): ReceiptEditDraft {
  return {
    ingredientId: String(receipt.ingredient_id),
    receivedDate: String(receipt.received_date).slice(0, 10),
    quantity: String(receipt.quantity_received),
    unitCost: String(receipt.unit_cost_vnd),
    fundingSource: receipt.funding_source,
    paymentChannel: receipt.payment_channel,
    note: receipt.note ?? "",
  };
}

export function buildReceiptEditPayload(
  draft: ReceiptEditDraft,
  state: ReceiptEditState,
): UpdateReceiptInput {
  const note = draft.note.trim() || null;
  if (state.isExpired) return { note };
  if (state.isUsed) {
    return {
      quantity_received: Number(draft.quantity),
      funding_source: draft.fundingSource,
      payment_channel: draft.paymentChannel,
      note,
    };
  }
  return {
    ingredient_id: Number(draft.ingredientId),
    received_date: draft.receivedDate,
    quantity_received: Number(draft.quantity),
    unit_cost_vnd: Number(draft.unitCost),
    funding_source: draft.fundingSource,
    payment_channel: draft.paymentChannel,
    note,
  };
}

export function validateReceiptEditDraft(
  draft: ReceiptEditDraft,
  state: ReceiptEditState,
  todayYmd: string,
): UiActionError | null {
  if (state.isExpired) return null;
  if (!draft.ingredientId || !draft.receivedDate || !draft.quantity || !draft.unitCost) {
    return { code: "VAL-001", message: "Dữ liệu chưa hợp lệ, vui lòng kiểm tra lại các trường được đánh dấu." };
  }
  if (draft.receivedDate > todayYmd) {
    return { code: "VAL-004", message: "Ngày nhập không được ở tương lai." };
  }
  const qty = Number(draft.quantity);
  const cost = Number(draft.unitCost);
  if (!Number.isFinite(qty) || qty <= 0 || !Number.isInteger(cost) || cost <= 0 || cost > INT4_MAX) {
    return { code: "VAL-003", message: "Giá trị số lượng hoặc số tiền phải lớn hơn 0." };
  }
  if (Math.round(qty * cost) > INT4_MAX) {
    return { code: "VAL-003", message: "Tổng tiền phiếu nhập vượt quá giới hạn cho phép." };
  }
  if (state.isUsed && Math.round(qty * 1000) < Math.round(state.usedQty * 1000)) {
    return { code: "BIZ-027", message: `Số lượng nhập không được nhỏ hơn phần đã xuất (${state.usedQty}).` };
  }
  return null;
}
