import type { NormalizedUser } from './types';

/**
 * AvatarResolver — the single place profile pictures are validated/cached.
 * Rules: https only, no embedded credentials, real platform URL or an
 * initials fallback. It NEVER substitutes another person's (e.g. the
 * streamer's) picture and never invents a random avatar.
 */
export function validateAvatarUrl(url: unknown): string | undefined {
  if (typeof url !== 'string' || !url.trim()) return undefined;
  try {
    const u = new URL(url.trim());
    if (u.protocol !== 'https:') return undefined;
    if (u.username || u.password) return undefined;
    if (!u.hostname.includes('.')) return undefined;
    return u.toString();
  } catch {
    return undefined;
  }
}

export function initialsFor(user: Pick<NormalizedUser, 'displayName' | 'username'>): string {
  const base = (user.displayName || user.username || '?').replace(/^@+/, '').trim();
  const parts = base.split(/\s+/)
    .map((part) => [...part].find((ch) => /[\p{L}\p{N}]/u.test(ch)) || '')
    .filter(Boolean);
  const letters = parts.length >= 2 ? parts[0] + parts[1]
    : [...base].filter((ch) => /[\p{L}\p{N}]/u.test(ch)).slice(0, 2).join('');
  return (letters || '?').toUpperCase();
}

export type ResolvedAvatar =
  | { kind: 'image'; url: string }
  | { kind: 'initials'; initials: string };

interface CacheEntry { url: string; expiresAt: number }

export class AvatarResolver {
  private cache = new Map<string, CacheEntry>();
  constructor(private ttlMs = 30 * 60_000, private maxEntries = 500) {}

  resolve(user: NormalizedUser): ResolvedAvatar {
    const key = `${user.platform}:${user.userId}`;
    const fresh = validateAvatarUrl(user.avatarUrl);
    if (fresh) {
      this.cache.delete(key);
      this.cache.set(key, { url: fresh, expiresAt: Date.now() + this.ttlMs });
      while (this.cache.size > this.maxEntries) {
        const oldest = this.cache.keys().next().value as string;
        this.cache.delete(oldest);
      }
      return { kind: 'image', url: fresh };
    }
    const hit = this.cache.get(key);
    if (hit && hit.expiresAt > Date.now()) {
      this.cache.delete(key); this.cache.set(key, hit); // LRU touch
      return { kind: 'image', url: hit.url };
    }
    if (hit) this.cache.delete(key);
    return { kind: 'initials', initials: initialsFor(user) };
  }

  /** Call when an <img> fails so a dead/expired URL is not retried forever. */
  invalidate(user: NormalizedUser): void {
    this.cache.delete(`${user.platform}:${user.userId}`);
  }
  get size(): number { return this.cache.size; }
  clear(): void { this.cache.clear(); }
}

export const avatarResolver = new AvatarResolver();
