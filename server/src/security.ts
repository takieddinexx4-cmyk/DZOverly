import { createHash, timingSafeEqual } from "node:crypto";
import type { IncomingMessage } from "node:http";

export function allowedOrigins(env: NodeJS.ProcessEnv = process.env): string[] {
  const raw = (env.ALLOWED_ORIGINS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  if (raw.length) return raw;
  // Default allowlist (never wildcard): the public site always; localhost
  // dev origins only outside production. Set ALLOWED_ORIGINS to override.
  const site = ["https://dzoverly.online", "https://www.dzoverly.online"];
  if (env.NODE_ENV === "production") return site;
  return [...site,
    "http://localhost:5173", "http://127.0.0.1:5173",
    "http://localhost:3000", "http://127.0.0.1:3000",
    "http://localhost:4000", "http://127.0.0.1:4000"];
}
export const originAllowed = (origin: string | undefined, list: string[]): boolean =>
  !origin || list.includes(origin); // non-browser clients send no Origin

const digest = (s: string) => createHash("sha256").update(s).digest();
export function apiKeys(env: NodeJS.ProcessEnv = process.env): string[] {
  return [...(env.API_KEYS ?? "").split(","), env.API_KEY ?? ""].map((s) => s.trim()).filter(Boolean);
}
/** Timing-safe check of `x-api-key` or `Authorization: Bearer <key>`. */
export function isAuthorized(req: IncomingMessage, keys: string[]): boolean {
  const header = req.headers["x-api-key"];
  const auth = req.headers.authorization ?? "";
  const presented = (Array.isArray(header) ? header[0] : header) ??
    (auth.toLowerCase().startsWith("bearer ") ? auth.slice(7).trim() : undefined);
  if (!presented || !keys.length) return false;
  const p = digest(presented);
  let ok = false;
  for (const k of keys) ok = timingSafeEqual(p, digest(k)) || ok; // check all keys, no early exit
  return ok;
}

export class RateLimiter {
  private hits = new Map<string, { count: number; resetAt: number }>();
  constructor(private windowMs: number, private max: number) {}
  /** Returns true if allowed. */
  check(key: string, now = Date.now()): boolean {
    if (this.hits.size > 10_000) {
      for (const [k, v] of this.hits) if (now >= v.resetAt) this.hits.delete(k);
    }
    const h = this.hits.get(key);
    if (!h || now >= h.resetAt) { this.hits.set(key, { count: 1, resetAt: now + this.windowMs }); return true; }
    return ++h.count <= this.max;
  }
}
export const clientIp = (req: IncomingMessage): string =>
  // Only trust X-Forwarded-For when explicitly behind a known proxy.
  (process.env.TRUST_PROXY === "true"
    ? String(req.headers["x-forwarded-for"] ?? "").split(",")[0].trim()
    : "") || req.socket.remoteAddress || "unknown";
