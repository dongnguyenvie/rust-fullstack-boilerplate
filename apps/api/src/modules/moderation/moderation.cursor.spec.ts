import { encodeCursor } from '@shared/pagination/cursor';
import { decodeOffset, encodeOffset } from './moderation.cursor';

describe('moderation cursor', () => {
  it('round-trips an offset', () => {
    expect(decodeOffset(encodeOffset(40))).toBe(40);
  });

  it('restarts the list on a missing or malformed cursor', () => {
    expect(decodeOffset(null)).toBe(0);
    expect(decodeOffset('not base64 json')).toBe(0);
    expect(decodeOffset(encodeCursor({ o: -1 }))).toBe(0);
    expect(decodeOffset(encodeCursor({ o: 1.5 }))).toBe(0);
    expect(decodeOffset(encodeCursor({ o: '3' }))).toBe(0);
  });
});
