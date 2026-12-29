/**
 * services/customer-import.helper.js — Chuẩn hóa & phân loại dữ liệu nhập khách hàng
 * CSV/Excel (UC-36, SCR-16).
 *
 * Thuần logic bộ nhớ + nạp batch ngữ cảnh, không query trong vòng lặp.
 */

import { isValidVnPhone, normalizePhone } from "../lib/phone.js";

export const IMPORT_TEMPLATE_HEADERS = Object.freeze([
  "phone",
  "full_name",
  "default_address",
  "primary_branch_id",
  "care_owner_username",
  "source_channel",
  "tags",
  "note",
  "has_prior_delivery_history",
  "opening_loyalty_stamps",
  "opening_loyalty_reason",
]);

export const MAX_IMPORT_ROWS = 500;
export const MAX_IMPORT_NOTE_LENGTH = 500;
export const MAX_IMPORT_REASON_LENGTH = 500;
export const MAX_IMPORT_TAGS = 5;

export const IMPORT_SOURCE_CHANNELS = Object.freeze([
  "ZALO",
  "FACEBOOK",
  "TIKTOK",
  "REFERRAL",
  "WALK_IN",
  "OTHER",
]);

function escapeCsvCell(value) {
  const text = String(value ?? "");
  if (/[",\r\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

/** Sinh chuỗi CSV UTF-8 BOM gồm 11 cột chuẩn + 1 dòng ví dụ giả lập. */
export function buildImportTemplateCsv() {
  const example = [
    "0909123456",
    "Khách Ví Dụ",
    "12 Nguyễn Trãi, Quận 1",
    "1",
    "",
    "ZALO",
    "Khách VIP;Thích ít ngọt",
    "Gọi trước 15 phút",
    "false",
    "",
    "",
  ];
  const headerLine = IMPORT_TEMPLATE_HEADERS.join(",");
  const exampleLine = example.map(escapeCsvCell).join(",");
  return `\uFEFF${headerLine}\r\n${exampleLine}\r\n`;
}

export function parseTagsInput(raw, tagsByLowerName = null) {
  if (raw === undefined || raw === null || raw === "") return { ok: true, value: [] };
  let items;
  if (Array.isArray(raw)) {
    items = raw;
  } else {
    const text = String(raw).trim();
    if (!text) return { ok: true, value: [] };
    const sep = text.includes(";") ? ";" : ",";
    items = text.split(sep);
  }
  const cleaned = [];
  for (const item of items) {
    const text = String(item ?? "")
      .normalize("NFC")
      .trim()
      .replace(/\s+/g, " ");
    if (!text) continue;
    if (text.length > 50) return { ok: false, issue: "TAG_TOO_LONG" };
    if (tagsByLowerName) {
      const matched = tagsByLowerName.get(text.toLowerCase());
      if (!matched) return { ok: false, issue: "TAG_NOT_FOUND" };
      if (!matched.is_active) return { ok: false, issue: "TAG_INACTIVE" };
      if (!cleaned.includes(matched.name)) cleaned.push(matched.name);
    } else {
      if (!cleaned.includes(text)) cleaned.push(text);
    }
  }
  if (cleaned.length > MAX_IMPORT_TAGS) return { ok: false, issue: "TOO_MANY_TAGS" };
  return { ok: true, value: cleaned };
}

export function parseBooleanFlag(raw) {
  if (raw === undefined || raw === null || raw === "") return { ok: true, value: false };
  if (typeof raw === "boolean") return { ok: true, value: raw };
  const text = String(raw).trim().toLowerCase();
  if (["true", "1", "yes", "có", "co"].includes(text)) return { ok: true, value: true };
  if (["false", "0", "no", "không", "khong"].includes(text)) return { ok: true, value: false };
  return { ok: false, issue: "INVALID_BOOLEAN" };
}

function normalizeSourceChannelValue(raw) {
  if (raw === undefined || raw === null || String(raw).trim() === "") return { ok: true, value: null };
  const text = String(raw).trim().toUpperCase();
  if (!IMPORT_SOURCE_CHANNELS.includes(text)) return { ok: false, issue: "INVALID_SOURCE_CHANNEL" };
  return { ok: true, value: text };
}

function parseOpeningStamps(raw, reasonRaw) {
  if (raw === undefined || raw === null || String(raw).trim() === "") {
    return { ok: true, stamps: 0, reason: null };
  }
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 0 || value > 4) {
    return { ok: false, issue: "INVALID_OPENING_STAMPS" };
  }
  if (value === 0) return { ok: true, stamps: 0, reason: null };
  const reason = String(reasonRaw ?? "").trim();
  if (!reason) return { ok: false, issue: "OPENING_REASON_REQUIRED" };
  if (reason.length > MAX_IMPORT_REASON_LENGTH) return { ok: false, issue: "OPENING_REASON_TOO_LONG" };
  return { ok: true, stamps: value, reason };
}

function checkSaleForbiddenFields({ row, isAdmin, authUser, scope, activeBranches }) {
  if (isAdmin) return null;
  const rawStamps = row.opening_loyalty_stamps;
  if (rawStamps !== undefined && rawStamps !== null && String(rawStamps).trim() !== "") {
    return "opening_loyalty_stamps";
  }
  const priorFlag = parseBooleanFlag(row.has_prior_delivery_history);
  if (priorFlag.ok && priorFlag.value) {
    return "has_prior_delivery_history";
  }
  const rawOwner = String(row.care_owner_username ?? "").trim().toLowerCase();
  if (rawOwner && rawOwner !== String(authUser?.username ?? "").trim().toLowerCase()) {
    return "care_owner_username";
  }
  const rawBranch = row.primary_branch_id;
  if (rawBranch !== undefined && rawBranch !== null && String(rawBranch).trim() !== "") {
    const branchId = Number(rawBranch);
    const allowed = scope.isGlobal || scope.branchIds.includes(String(branchId));
    const exists = activeBranches.some((b) => Number(b.id) === branchId);
    if (!allowed && exists) return "primary_branch_id";
  }
  return null;
}

function parseBranchAndOwner({ row, authUser, isAdmin, scope, activeBranches, usersByUsername, defaultBranchId, issues }) {
  let primaryBranchId = null;
  if (row.primary_branch_id !== undefined && row.primary_branch_id !== null && row.primary_branch_id !== "") {
    const bid = Number(row.primary_branch_id);
    if (!Number.isInteger(bid) || bid <= 0 || !activeBranches.some((b) => Number(b.id) === bid)) {
      issues.push({ field: "primary_branch_id", issue: "INVALID_BRANCH" });
    } else {
      primaryBranchId = bid;
    }
  }
  if (primaryBranchId === null) {
    if (!isAdmin && !scope.isGlobal && scope.branchIds.length > 0) {
      primaryBranchId = Number(scope.branchIds[0]);
    } else {
      primaryBranchId = defaultBranchId;
    }
  }
  let careOwnerUserId = authUser.id;
  const rawUsername = String(row.care_owner_username ?? "").trim();
  if (rawUsername) {
    const matched = usersByUsername.get(rawUsername.toLowerCase());
    if (!matched) issues.push({ field: "care_owner_username", issue: "USER_NOT_FOUND" });
    else careOwnerUserId = matched.id;
  }
  return { primaryBranchId, careOwnerUserId };
}

function normalizeSingleImportRow({ row, rowNumber, authUser, isAdmin, scope, activeBranches, usersByUsername, defaultBranchId, tagsByLowerName = null }) {
  const issues = [];
  const rawPhone = String(row.phone ?? "").trim();
  const phone = rawPhone ? normalizePhone(rawPhone) : "";
  if (!phone) issues.push({ field: "phone", issue: "REQUIRED" });
  else if (!isValidVnPhone(phone)) issues.push({ field: "phone", issue: "INVALID_PHONE" });

  const fullName = String(row.full_name ?? "").trim();
  if (!fullName) issues.push({ field: "full_name", issue: "REQUIRED" });

  const source = normalizeSourceChannelValue(row.source_channel);
  if (!source.ok) issues.push({ field: "source_channel", issue: source.issue });

  const tagsRes = parseTagsInput(row.tags, tagsByLowerName);
  if (!tagsRes.ok) issues.push({ field: "tags", issue: tagsRes.issue });

  const noteText = row.note === undefined || row.note === null ? "" : String(row.note).trim();
  const note = noteText === "" ? null : noteText;
  if (note && note.length > MAX_IMPORT_NOTE_LENGTH) issues.push({ field: "note", issue: "TOO_LONG" });

  const boolRes = parseBooleanFlag(row.has_prior_delivery_history);
  if (!boolRes.ok) issues.push({ field: "has_prior_delivery_history", issue: boolRes.issue });

  const opening = parseOpeningStamps(row.opening_loyalty_stamps, row.opening_loyalty_reason);
  if (!opening.ok) issues.push({ field: "opening_loyalty_stamps", issue: opening.issue });

  const ownerAndBranch = parseBranchAndOwner({
    row, authUser, isAdmin, scope, activeBranches, usersByUsername, defaultBranchId, issues,
  });

  if (issues.length > 0) {
    return { ok: false, rowNumber, phone: phone || rawPhone || null, issues };
  }
  return {
    ok: true,
    rowNumber,
    phone,
    fullName,
    defaultAddress: String(row.default_address ?? "").trim() || null,
    primaryBranchId: ownerAndBranch.primaryBranchId,
    careOwnerUserId: ownerAndBranch.careOwnerUserId,
    sourceChannel: source.value,
    tags: tagsRes.value,
    note,
    hasPriorDeliveryHistory: boolRes.value,
    openingStamps: opening.stamps,
    loyaltyStampCount: opening.stamps,
    openingReason: opening.reason,
  };
}

function buildFillEmptyPatch(existing, parsed) {
  const patch = {};
  if (parsed.defaultAddress && !String(existing.default_address ?? "").trim()) {
    patch.defaultAddress = parsed.defaultAddress;
  }
  if (parsed.primaryBranchId && existing.primary_branch_id == null) {
    patch.primaryBranchId = parsed.primaryBranchId;
  }
  if (parsed.sourceChannel && !existing.source_channel) {
    patch.sourceChannel = parsed.sourceChannel;
  }
  if (parsed.tags.length > 0 && (!Array.isArray(existing.tags) || existing.tags.length === 0)) {
    patch.tags = parsed.tags;
  }
  if (parsed.note && !String(existing.note ?? "").trim()) {
    patch.note = parsed.note;
  }
  return Object.keys(patch).length > 0 ? patch : null;
}

function classifyExistingRow({ parsed, existing, duplicateStrategy, isAdmin, scope, authUser }) {
  if (duplicateStrategy !== "FILL_EMPTY") {
    return {
      status: "SKIPPED",
      issues: [{ field: "phone", issue: "DUPLICATE_PHONE" }],
    };
  }
  if (!isAdmin) {
    const branchOk =
      scope.hasAccess &&
      (scope.isGlobal ||
        (existing.primary_branch_id != null &&
          scope.branchIds.includes(String(existing.primary_branch_id))));
    const ownerOk = String(existing.care_owner_user_id ?? "") === String(authUser.id);
    if (!branchOk || !ownerOk) {
      return {
        status: "FAILED",
        issues: [{ field: "phone", issue: "FORBIDDEN_UPDATE_SCOPE" }],
      };
    }
  }
  const patch = buildFillEmptyPatch(existing, parsed);
  if (!patch) {
    return {
      status: "SKIPPED",
      issues: [{ field: "phone", issue: "NO_EMPTY_FIELDS" }],
    };
  }
  return { status: "UPDATED", issues: undefined, patch };
}

function classifyOneRow({ row, rowNumber, seenPhones, ctx }) {
  const parsed = normalizeSingleImportRow({ row, rowNumber, ...ctx });
  if (!parsed.ok) {
    return { outcome: "FAILED", result: { row_number: rowNumber, status: "FAILED", phone: parsed.phone, issues: parsed.issues } };
  }
  if (seenPhones.has(parsed.phone)) {
    return {
      outcome: "FAILED",
      result: {
        row_number: rowNumber,
        status: "FAILED",
        phone: parsed.phone,
        issues: [{ field: "phone", issue: "DUPLICATE_IN_FILE" }],
      },
    };
  }
  seenPhones.add(parsed.phone);

  const existing = ctx.existingByPhone.get(parsed.phone) ?? null;
  if (!existing) {
    return { outcome: "CREATED", parsed, result: { row_number: rowNumber, status: "CREATED", phone: parsed.phone } };
  }
  const cls = classifyExistingRow({
    parsed,
    existing,
    duplicateStrategy: ctx.duplicateStrategy,
    isAdmin: ctx.isAdmin,
    scope: ctx.scope,
    authUser: ctx.authUser,
  });
  if (cls.status === "FAILED") {
    return { outcome: "FAILED", result: { row_number: rowNumber, status: "FAILED", phone: parsed.phone, issues: cls.issues } };
  }
  if (cls.status === "SKIPPED") {
    return { outcome: "SKIPPED", result: { row_number: rowNumber, status: "SKIPPED", phone: parsed.phone, issues: cls.issues } };
  }
  return {
    outcome: "UPDATED",
    update: { id: existing.id, phone: parsed.phone, ...cls.patch },
    result: { row_number: rowNumber, status: "UPDATED", phone: parsed.phone },
  };
}

/**
 * Phân loại toàn bộ dòng nhập khách hàng (PREVIEW/COMMIT dùng chung).
 * Trả `forbiddenViolation` nếu SALE_CSKH gửi trường chỉ ADMIN để service ném 403 AUTH-002.
 */
export function validateAndClassifyImportRows({
  rows,
  authUser,
  isAdmin,
  scope,
  duplicateStrategy = "SKIP",
  existingByPhone = new Map(),
  activeBranches = [],
  usersByUsername = new Map(),
  defaultBranchId = null,
  tagsByLowerName = null,
}) {
  for (const row of rows) {
    const violation = checkSaleForbiddenFields({ row, isAdmin, authUser, scope, activeBranches });
    if (violation) return { forbiddenViolation: violation };
  }
  const ctx = {
    authUser, isAdmin, scope, activeBranches, usersByUsername, defaultBranchId, existingByPhone, duplicateStrategy, tagsByLowerName,
  };
  const seenPhones = new Set();
  const results = [];
  const toCreate = [];
  const toUpdate = [];
  const summary = { total: rows.length, valid: 0, created: 0, updated: 0, skipped: 0, failed: 0 };

  for (let i = 0; i < rows.length; i++) {
    const item = classifyOneRow({ row: rows[i] ?? {}, rowNumber: i + 1, seenPhones, ctx });
    results.push(item.result);
    if (item.outcome === "CREATED") {
      summary.valid++;
      summary.created++;
      toCreate.push(item.parsed);
    } else if (item.outcome === "UPDATED") {
      summary.valid++;
      summary.updated++;
      toUpdate.push(item.update);
    } else if (item.outcome === "SKIPPED") {
      summary.skipped++;
    } else {
      summary.failed++;
    }
  }

  return { forbiddenViolation: null, summary, results, toCreate, toUpdate };
}
