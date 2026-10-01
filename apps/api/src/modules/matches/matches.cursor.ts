/** Opaque cursors; a malformed one restarts the list. */
function encode(value: unknown): string {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

function decode<T>(raw: string | null | undefined): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')) as T;
  } catch {
    return null;
  }
}

export interface MatchCursor {
  /** ISO time of the last match on the previous page. */
  t: string;
  id: string;
}

export function encodeMatchCursor(cursor: MatchCursor): string {
  return encode(cursor);
}

export function decodeMatchCursor(raw?: string | null): { createdAt: Date; id: string } | null {
  const value = decode<Partial<MatchCursor>>(raw);
  const createdAt = value?.t ? new Date(value.t) : null;
  if (!createdAt || Number.isNaN(createdAt.getTime()) || typeof value?.id !== 'string') return null;
  return { createdAt, id: value.id };
}

export interface LikesCursor {
  /** Rank: 2 = super like, 1 = priority like (SUB-39), 0 = other. */
  s: number;
  t: string;
  id: string;
}

export function encodeLikesCursor(cursor: LikesCursor): string {
  return encode(cursor);
}

export function decodeLikesCursor(raw?: string | null): { rank: number; likedAt: Date; id: string } | null {
  const value = decode<Partial<LikesCursor>>(raw);
  const likedAt = value?.t ? new Date(value.t) : null;
  if (!likedAt || Number.isNaN(likedAt.getTime()) || typeof value?.id !== 'string') return null;
  return { rank: typeof value.s === 'number' ? value.s : 0, likedAt, id: value.id };
}
