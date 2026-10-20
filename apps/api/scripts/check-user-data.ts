import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { USER_DATA_REGISTRY } from '@modules/users/user-data.registry';

/**
 * ENG-129: every Prisma model is classified in USER_DATA_REGISTRY (purge / keep / none).
 * Fails when a model is missing or unknown, when a model with a member-id column is `none`,
 * or when a `purge` file does not delete or update that model's rows.
 * Prints each problem; exits 1 when there are any.
 */
const SCHEMA_DIR = resolve(__dirname, '../prisma/schema');
const MODULES_DIR = resolve(__dirname, '../src/modules');
/** uuid columns that point at a member (`userId`, `ownerUserId`, `swiperId`, …). */
const MEMBER_ID =
  /^(userId|\w+UserId|ownerId|(swiper|target|blocker|blocked|reporter|reported|viewer|candidate|inviter|invitee|caller|callee|sender|userLow|userHigh)Id)$/;

const models = new Map<string, string[]>();
for (const file of readdirSync(SCHEMA_DIR).filter((f) => f.endsWith('.prisma'))) {
  const source = readFileSync(join(SCHEMA_DIR, file), 'utf8');
  for (const [, name = '', body = ''] of source.matchAll(/^model (\w+) \{([\s\S]*?)^\}/gm)) {
    const memberColumns = [...body.matchAll(/^\s+(\w+)\s+String\??\s.*@db\.Uuid/gm)]
      .map((m) => m[1] ?? '')
      .filter((f) => MEMBER_ID.test(f));
    models.set(name, memberColumns);
  }
}

const problems: string[] = [];
for (const [name, memberColumns] of models) {
  const fate = USER_DATA_REGISTRY[name];
  if (!fate) {
    problems.push(`${name}: not in USER_DATA_REGISTRY (users/user-data.registry.ts)`);
  } else if ('none' in fate && memberColumns.length) {
    problems.push(`${name}: marked none but holds member ids (${memberColumns.join(', ')})`);
  } else if ('purge' in fate) {
    const accessor = name.charAt(0).toLowerCase() + name.slice(1);
    let source = '';
    try {
      source = readFileSync(join(MODULES_DIR, fate.purge), 'utf8');
    } catch {
      problems.push(`${name}: purge file ${fate.purge} not found`);
      continue;
    }
    if (!new RegExp(`\\.${accessor}\\.(deleteMany|updateMany)\\(`).test(source)) {
      problems.push(`${name}: ${fate.purge} has no ${accessor}.deleteMany / updateMany`);
    }
  }
}
for (const name of Object.keys(USER_DATA_REGISTRY)) {
  if (!models.has(name)) problems.push(`${name}: in USER_DATA_REGISTRY but not a Prisma model`);
}

for (const problem of problems) console.log(problem);
console.log(`${problems.length} problem(s), ${models.size} models`);
process.exit(problems.length ? 1 : 0);
