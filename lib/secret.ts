import { createHash, createHmac, timingSafeEqual } from "node:crypto";

const secret = () => process.env.STATUS_SECRET ?? "";

export function isOwner(candidate: string): boolean {
  if (!secret()) return false;
  const a = createHash("sha256").update(candidate).digest();
  const b = createHash("sha256").update(secret()).digest();
  return timingSafeEqual(a, b);
}

// Short tag that proves a dated link was generated here, so made-up dates are not recorded.
export function tagFor(date: string): string {
  return createHmac("sha256", secret()).update(date).digest("hex").slice(0, 6);
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isDate(value: string): boolean {
  return DATE_RE.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));
}

// "2026-12-14-a1b2c3" -> "2026-12-14" when the tag is valid.
export function parseVersion(version: string): string | null {
  const date = version.slice(0, 10);
  const tag = version.slice(11);
  if (!secret() || !isDate(date) || version[10] !== "-") return null;
  const expected = tagFor(date);
  if (tag.length !== expected.length) return null;
  return timingSafeEqual(Buffer.from(tag), Buffer.from(expected)) ? date : null;
}

export function todayInIsrael(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem" }).format(now);
}
