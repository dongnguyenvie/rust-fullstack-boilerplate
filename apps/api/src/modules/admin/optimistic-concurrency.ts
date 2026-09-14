import { ConflictException } from '@nestjs/common';

export const VERSION_CONFLICT_CODE = 'RESOURCE_VERSION_CONFLICT';

/**
 * Raised when a caller's expected version no longer matches.
 *
 * Carries the fields that actually changed, not just "someone else edited
 * this". A conflict message with no diff leaves the operator to reload, squint,
 * and guess what to redo — which in practice means they paste their edit back
 * over whatever the other person did, which is the outcome the check existed to
 * prevent.
 */
export class VersionConflictError extends ConflictException {
  constructor(entity: string, expected: number, actual: number, changedFields: string[]) {
    super({
      code: VERSION_CONFLICT_CODE,
      message: `${entity} was changed by someone else.`,
      expectedVersion: expected,
      actualVersion: actual,
      changedFields,
    });
  }
}

/**
 * `JSON.stringify` throws on BigInt, and some columns are BigInt.
 *
 * Without this the diff below dies while *building the conflict message*,
 * turning a recoverable "someone else edited this" into a 500.
 */
const stableJson = (value: unknown): string =>
  JSON.stringify(value ?? null, (_key, inner) => (typeof inner === 'bigint' ? inner.toString() : inner));

/**
 * Fields that differ between what the caller last saw and what is stored.
 *
 * Compared by JSON value rather than reference so dates, arrays and nested
 * objects report honestly instead of always reading as changed.
 */
export function diffFields(before: Record<string, unknown>, after: Record<string, unknown>): string[] {
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  const changed: string[] = [];

  for (const key of keys) {
    if (stableJson(before[key]) !== stableJson(after[key])) {
      changed.push(key);
    }
  }
  return changed.sort();
}

/**
 * Guard a mutation on the version the caller last read.
 *
 * `apply` must scope its own write to that version — passing the check and then
 * writing unconditionally reintroduces the race in the window between the two.
 * The callback returning 0 rows is what proves the write was still safe when it
 * happened, rather than merely having been safe a moment earlier.
 */
export async function withVersionGuard<T>(
  entity: string,
  expectedVersion: number,
  current: { version: number } & Record<string, unknown>,
  apply: () => Promise<{ count: number } | T>,
  attempted: Record<string, unknown> = {},
): Promise<T> {
  if (current.version !== expectedVersion) {
    throw new VersionConflictError(entity, expectedVersion, current.version, diffFields(current, attempted));
  }

  const result = await apply();

  if (typeof result === 'object' && result !== null && 'count' in result && (result as { count: number }).count === 0) {
    // The version moved between the read and the write. Rare, and precisely the
    // case an unconditional update would have silently overwritten.
    throw new VersionConflictError(entity, expectedVersion, current.version + 1, Object.keys(attempted));
  }

  return result as T;
}
