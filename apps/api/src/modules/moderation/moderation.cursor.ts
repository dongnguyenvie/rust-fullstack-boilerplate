/**
 * Opaque offset cursors for the moderator queues. Their order (priority, report
 * count, age) is not a keyset a cursor could hold, and queues are short; a
 * malformed cursor restarts the list.
 */
export function encodeOffset(offset: number): string {
  return Buffer.from(JSON.stringify({ o: offset })).toString('base64url');
}

export function decodeOffset(raw?: string | null): number {
  if (!raw) return 0;
  try {
    const value = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')) as { o?: unknown };
    return typeof value.o === 'number' && Number.isInteger(value.o) && value.o >= 0 ? value.o : 0;
  } catch {
    return 0;
  }
}
