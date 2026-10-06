import { encodeCursor, tryDecodeCursor } from '@modules/@shared/pagination/cursor';

/**
 * Opaque offset cursors for the moderator queues. Their order (priority, report
 * count, age) is not a keyset a cursor could hold, and queues are short; a
 * malformed cursor restarts the list.
 */
export function encodeOffset(offset: number): string {
  return encodeCursor({ o: offset });
}

export function decodeOffset(raw?: string | null): number {
  const value = tryDecodeCursor<{ o: unknown }>(raw);
  return typeof value?.o === 'number' && Number.isInteger(value.o) && value.o >= 0 ? value.o : 0;
}
