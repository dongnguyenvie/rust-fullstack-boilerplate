import { deckPageInfo, decodeCursor, encodeCursor } from './discovery.cursor';

describe('discovery cursor', () => {
  it('DIS-12: round-trips the widen step and the jitter day', () => {
    expect(decodeCursor(encodeCursor({ step: 2, day: '2026-03-15' }))).toEqual({
      step: 2,
      day: '2026-03-15',
    });
  });

  it('DIS-12: a missing or malformed cursor starts the deck over', () => {
    expect(decodeCursor(undefined)).toBeNull();
    expect(decodeCursor('not-a-cursor')).toBeNull();
    expect(decodeCursor(encodeCursor({ step: -1, day: '2026-03-15' }))).toBeNull();
    expect(decodeCursor(encodeCursor({ step: 1.5, day: '2026-03-15' }))).toBeNull();
    expect(decodeCursor(encodeCursor({ step: 1 }))).toBeNull();
  });

  it('DIS-23: no next page once exhausted', () => {
    expect(deckPageInfo(null, null)).toEqual({
      hasNextPage: false,
      hasPreviousPage: false,
      startCursor: null,
      endCursor: null,
    });
  });

  it('DIS-12: the end cursor is the next page; a page fetched with `after` has a previous page', () => {
    expect(deckPageInfo('prev', 'next')).toEqual({
      hasNextPage: true,
      hasPreviousPage: true,
      startCursor: null,
      endCursor: 'next',
    });
  });
});
