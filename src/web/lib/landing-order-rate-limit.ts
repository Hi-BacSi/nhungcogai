export const IP_LIMIT = 5;
export const IP_WINDOW_MS = 10 * 60 * 1000;
export const GROUP_LIMIT = 15;
export const GROUP_WINDOW_MS = 60 * 1000;
export const DUPLICATE_WINDOW_MS = 15 * 1000;

const ipBuckets = new Map<string, number[]>();
let groupEvents: number[] = [];
const sentFingerprints = new Map<string, number>();

function pruneOld(timestamps: number[], cutoff: number): number[] {
  return timestamps.filter((ts) => ts > cutoff);
}

export function buildOrderFingerprint(input: {
  phone: string;
  packageId: string;
  deliveryMethod: string;
  address: string;
}): string {
  const normalizedAddress = input.address.trim().toLowerCase().replace(/\s+/g, " ");
  return [input.phone, input.packageId, input.deliveryMethod, normalizedAddress].join("|");
}

export function isDuplicateOrder(fingerprint: string, now = Date.now()): boolean {
  const sentAt = sentFingerprints.get(fingerprint);
  if (sentAt === undefined) return false;
  if (now - sentAt <= DUPLICATE_WINDOW_MS) return true;
  sentFingerprints.delete(fingerprint);
  return false;
}

export function markOrderSent(fingerprint: string, now = Date.now()): void {
  sentFingerprints.set(fingerprint, now);
}

export type RateLimitResult =
  | { allowed: true }
  | { allowed: false; retryAfterSec: number; reason: "ip" | "group" };

export function checkAndRecordRateLimit(ip: string, now = Date.now()): RateLimitResult {
  const ipCutoff = now - IP_WINDOW_MS;
  const ipList = pruneOld(ipBuckets.get(ip) ?? [], ipCutoff);
  if (ipList.length >= IP_LIMIT) {
    ipBuckets.set(ip, ipList);
    const waitMs = ipList[0] + IP_WINDOW_MS - now;
    return { allowed: false, retryAfterSec: Math.max(1, Math.ceil(waitMs / 1000)), reason: "ip" };
  }
  const groupCutoff = now - GROUP_WINDOW_MS;
  groupEvents = pruneOld(groupEvents, groupCutoff);
  if (groupEvents.length >= GROUP_LIMIT) {
    const waitMs = groupEvents[0] + GROUP_WINDOW_MS - now;
    return { allowed: false, retryAfterSec: Math.max(1, Math.ceil(waitMs / 1000)), reason: "group" };
  }
  ipList.push(now);
  ipBuckets.set(ip, ipList);
  groupEvents.push(now);
  return { allowed: true };
}

export function resetLandingOrderRateLimit(): void {
  ipBuckets.clear();
  groupEvents = [];
  sentFingerprints.clear();
}
