import { encodeCursor, tryDecodeCursor } from '@modules/@shared/pagination/cursor';
import type { PageInfo } from '@modules/@shared/dtos/cursor-output.factory';

/** Opaque deck cursor: the widen step the previous page reached and the jitter day. */
export interface DeckCursor {
  /** Index into the widen ladder; 0 = the viewer's own filters. */
  step: number;
  /** UTC day (YYYY-MM-DD) the jitter was seeded with, so one deck keeps one order. */
  day: string;
}

export { encodeCursor };

/** Returns null for a missing or malformed cursor: the deck then starts over. */
export function decodeCursor(raw?: string | null): DeckCursor | null {
  const value = tryDecodeCursor<DeckCursor>(raw);
  if (value && Number.isInteger(value.step) && value.step! >= 0 && typeof value.day === 'string') {
    return { step: value.step!, day: value.day };
  }
  return null;
}

/** The deck cursor marks a widen step, not a row, so the page has only an end cursor (null once exhausted). */
export function deckPageInfo(after: string | null | undefined, next: string | null): PageInfo {
  return { hasNextPage: next !== null, hasPreviousPage: Boolean(after), startCursor: null, endCursor: next };
}
