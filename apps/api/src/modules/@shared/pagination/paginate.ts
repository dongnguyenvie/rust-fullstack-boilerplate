import type { PageInfo } from '../dtos/cursor-output.factory';
import { encodeCursor } from './cursor';

export interface PageOptions<T> {
  /** Page size the query was built for: it fetched `first + 1` rows. */
  first: number;
  /** Cursor the page started after; its presence means an earlier page exists. */
  after?: string | null;
  /** Keyset payload of a row, encoded into that row's cursor. */
  cursorOf: (row: T) => object;
}

/**
 * Builds `{ data, pageInfo }` (the `<Op>Output` page shape) from rows fetched with `take: first + 1`.
 * The extra row, if any, is dropped and sets `hasNextPage`.
 */
export function paginate<T>(
  rows: T[],
  { first, after, cursorOf }: PageOptions<T>,
): { data: T[]; pageInfo: PageInfo } {
  const hasNextPage = rows.length > first;
  const data = hasNextPage ? rows.slice(0, first) : rows;
  const head = data[0];
  const tail = data[data.length - 1];
  return {
    data,
    pageInfo: {
      hasNextPage,
      hasPreviousPage: Boolean(after),
      startCursor: head ? encodeCursor(cursorOf(head)) : null,
      endCursor: tail ? encodeCursor(cursorOf(tail)) : null,
    },
  };
}
