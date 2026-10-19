import { paginate } from './paginate';
import { tryDecodeCursor } from './cursor';

interface Row {
  id: string;
}

const rows = (n: number): Row[] => Array.from({ length: n }, (_, i) => ({ id: `r${i + 1}` }));
const cursorOf = (row: Row) => ({ id: row.id });

describe('paginate', () => {
  it('ENG-61: drops the extra (first + 1) row and sets hasNextPage', () => {
    const page = paginate(rows(4), { first: 3, cursorOf });
    expect(page.data.map((r) => r.id)).toEqual(['r1', 'r2', 'r3']);
    expect(page.pageInfo.hasNextPage).toBe(true);
  });

  it('ENG-61: a short page has no next page and keeps every row', () => {
    const page = paginate(rows(2), { first: 3, cursorOf });
    expect(page.data).toHaveLength(2);
    expect(page.pageInfo.hasNextPage).toBe(false);
  });

  it('ENG-61: exactly `first` rows means no next page', () => {
    const page = paginate(rows(3), { first: 3, cursorOf });
    expect(page.data).toHaveLength(3);
    expect(page.pageInfo.hasNextPage).toBe(false);
  });

  it('ENG-61: start and end cursors encode cursorOf of the first and last returned rows', () => {
    const page = paginate(rows(4), { first: 3, cursorOf });
    expect(tryDecodeCursor(page.pageInfo.startCursor)).toEqual({ id: 'r1' });
    // The dropped probe row (r4) never becomes the end cursor.
    expect(tryDecodeCursor(page.pageInfo.endCursor)).toEqual({ id: 'r3' });
  });

  it('hasPreviousPage follows the presence of `after`', () => {
    expect(paginate(rows(1), { first: 3, cursorOf }).pageInfo.hasPreviousPage).toBe(false);
    expect(paginate(rows(1), { first: 3, after: null, cursorOf }).pageInfo.hasPreviousPage).toBe(false);
    expect(paginate(rows(1), { first: 3, after: 'abc', cursorOf }).pageInfo.hasPreviousPage).toBe(true);
  });

  it('an empty page has null cursors and no next page', () => {
    const cursor = jest.fn(cursorOf);
    const page = paginate<Row>([], { first: 3, after: 'abc', cursorOf: cursor });
    expect(page).toEqual({
      data: [],
      pageInfo: { hasNextPage: false, hasPreviousPage: true, startCursor: null, endCursor: null },
    });
    expect(cursor).not.toHaveBeenCalled();
  });
});
