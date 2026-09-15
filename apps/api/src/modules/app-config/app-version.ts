/** Parses `major.minor.patch`, ignoring any pre-release or build suffix (APP-24). Null when it is not a version. */
export function parseVersion(value: string | null | undefined): [number, number, number] | null {
  const match = /^(\d+)\.(\d+)\.(\d+)/.exec((value ?? '').trim());
  return match ? [Number(match[1]), Number(match[2]), Number(match[3])] : null;
}

/** True when `version` is strictly below `target`. An unparsable side never counts as outdated (fail-open, APP-27). */
export function isBelow(version: string | null | undefined, target: string | null | undefined): boolean {
  const a = parseVersion(version);
  const b = parseVersion(target);
  if (!a || !b) return false;
  for (let i = 0; i < 3; i++) {
    if (a[i]! !== b[i]!) return a[i]! < b[i]!;
  }
  return false;
}
