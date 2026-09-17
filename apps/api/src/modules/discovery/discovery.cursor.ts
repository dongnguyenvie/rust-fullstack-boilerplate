/** Opaque deck cursor: the widen step the previous page reached and the jitter day. */
export interface DeckCursor {
  /** Index into the widen ladder; 0 = the viewer's own filters. */
  step: number;
  /** UTC day (YYYY-MM-DD) the jitter was seeded with, so one deck keeps one order. */
  day: string;
}

export function encodeCursor(cursor: DeckCursor): string {
  return Buffer.from(JSON.stringify(cursor)).toString('base64url');
}

/** Returns null for a missing or malformed cursor: the deck then starts over. */
export function decodeCursor(raw?: string | null): DeckCursor | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')) as Partial<DeckCursor>;
    if (Number.isInteger(value.step) && value.step! >= 0 && typeof value.day === 'string') {
      return { step: value.step!, day: value.day };
    }
  } catch {
    // fall through
  }
  return null;
}
