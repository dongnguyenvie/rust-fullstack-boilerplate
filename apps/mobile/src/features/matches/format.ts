/** MAT-26: exact up to 99, then "99+". */
export function likesCount(count: number): string {
  return count > 99 ? '99+' : String(count);
}
