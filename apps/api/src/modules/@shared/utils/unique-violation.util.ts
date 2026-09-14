/**
 * Unique-key rejection, in both shapes this stack produces: Prisma's own
 * `P2002` and the `DriverAdapterError` wrapping SQLSTATE 23505 that
 * `@prisma/adapter-pg` surfaces.
 *
 * Shared because telling "this row already exists" apart from "the database
 * is unreachable" is a correctness decision in more than one place: a race
 * may answer 409, but treating an outage as a duplicate silently drops a
 * write that never happened.
 */
export function isUniqueViolation(error: unknown): boolean {
  if ((error as { code?: string })?.code === 'P2002') return true;
  const cause = (error as { name?: string; cause?: { code?: string; originalCode?: string } })?.cause;
  if ((error as { name?: string })?.name === 'DriverAdapterError' && cause) {
    return cause.code === '23505' || cause.originalCode === '23505';
  }
  return String((error as { code?: string })?.code) === '23505';
}
