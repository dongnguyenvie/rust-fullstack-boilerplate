#!/usr/bin/env node
/**
 * Migration folder gate (ENG-550): `apps/api/prisma/migrations/` holds only `migration_lock.toml` and
 * one folder per migration, named `<14-digit UTC timestamp>_<snake_case name>`, with a `migration.sql`.
 * No two folders share a timestamp (Prisma orders by folder name, so two workers' migrations made in
 * the same second apply in an order nobody chose), and `<timestamp>_baseline` is the first.
 * Reads the folder only; no database.
 *
 * Usage: node scripts/check-migrations.mjs   (exits 1 on any finding)
 */
import { existsSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const MIGRATIONS = join(REPO_ROOT, 'apps/api/prisma/migrations');
const FOLDER = /^(\d{14})_([a-z0-9]+(?:_[a-z0-9]+)*)$/;
const FILES = new Set(['migration_lock.toml']);

const problems = [];
const byStamp = new Map();
const folders = [];

for (const entry of readdirSync(MIGRATIONS, { withFileTypes: true })) {
  if (!entry.isDirectory()) {
    if (!FILES.has(entry.name)) problems.push(`not a migration folder: ${entry.name}`);
    continue;
  }
  const match = FOLDER.exec(entry.name);
  if (!match) {
    problems.push(`name is not <YYYYMMDDHHMMSS>_<snake_case>: ${entry.name}`);
    continue;
  }
  const [, stamp, name] = match;
  if (!validStamp(stamp)) problems.push(`timestamp is not a date and time: ${entry.name}`);
  if (!existsSync(join(MIGRATIONS, entry.name, 'migration.sql')))
    problems.push(`no migration.sql: ${entry.name}`);
  byStamp.set(stamp, [...(byStamp.get(stamp) ?? []), entry.name]);
  folders.push({ folder: entry.name, stamp, name });
}

for (const [stamp, names] of byStamp)
  if (names.length > 1) problems.push(`timestamp ${stamp} is used by ${names.join(', ')}`);

folders.sort((a, b) => a.folder.localeCompare(b.folder));
const baselines = folders.filter((f) => f.name === 'baseline');
if (baselines.length !== 1)
  problems.push(`expected one <timestamp>_baseline folder, found ${baselines.length}`);
else if (folders[0] !== baselines[0])
  problems.push(`${folders[0].folder} sorts before ${baselines[0].folder}: the baseline comes first`);

function validStamp(stamp) {
  const [y, mo, d, h, mi, s] = [0, 4, 6, 8, 10, 12].map((i, n) => Number(stamp.slice(i, n ? i + 2 : 4)));
  const date = new Date(Date.UTC(y, mo - 1, d, h, mi, s));
  return (
    date.getUTCFullYear() === y &&
    date.getUTCMonth() === mo - 1 &&
    date.getUTCDate() === d &&
    date.getUTCHours() === h &&
    date.getUTCMinutes() === mi &&
    date.getUTCSeconds() === s
  );
}

const where = relative(REPO_ROOT, MIGRATIONS);
if (problems.length) {
  console.error(problems.map((p) => `${where}: ${p}`).join('\n'));
  console.error(
    `\n${problems.length} migration folder problem(s). Rename a folder that is not applied anywhere yet; ` +
      'an applied one keeps its name (ENG-400).',
  );
  process.exit(1);
}
console.log(`check:migrations: ${folders.length} migration(s), unique timestamps, baseline first`);
