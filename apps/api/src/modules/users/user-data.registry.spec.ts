import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { Prisma } from '@core/prisma/generated';
import { USER_DATA_REGISTRY, type UserDataFate } from './user-data.registry';

const MODULES_DIR = resolve(__dirname, '..');
const accessor = (model: string) => model.charAt(0).toLowerCase() + model.slice(1);
const entries = Object.entries(USER_DATA_REGISTRY) as [string, UserDataFate][];
const purged = entries.flatMap(([model, fate]) => ('purge' in fate ? [[model, fate.purge] as const] : []));
const kept = entries.flatMap(([model, fate]) => ('keep' in fate ? [[model, fate.keep] as const] : []));

/** A cheap mirror of `pnpm --filter api check:user-data` (scripts/check-user-data.ts). */
describe('USER_DATA_REGISTRY', () => {
  it('ENG-129: classifies every Prisma model', () => {
    const missing = Object.values(Prisma.ModelName).filter((model) => !(model in USER_DATA_REGISTRY));
    expect(missing).toEqual([]);
  });

  it('ENG-129: lists only Prisma models', () => {
    const models = new Set<string>(Object.values(Prisma.ModelName));
    expect(Object.keys(USER_DATA_REGISTRY).filter((model) => !models.has(model))).toEqual([]);
  });

  it.each(entries)('ENG-129: %s has exactly one fate', (_model, fate) => {
    const kinds = (['purge', 'keep', 'none'] as const).filter((k) => k in fate);
    expect(kinds).toHaveLength(1);
    if ('none' in fate) expect(fate.none).toBe(true);
  });

  it.each(kept)('ACC-61: %s says why it outlives the purge', (_model, reason) => {
    expect(reason.trim().length).toBeGreaterThan(10);
  });

  it.each(purged)('ACC-61: %s is deleted by its purge file %s', (model, file) => {
    const path = join(MODULES_DIR, file);
    expect(existsSync(path)).toBe(true);
    expect(readFileSync(path, 'utf8')).toMatch(
      new RegExp(`\\.${accessor(model)}\\.(deleteMany|updateMany)\\(`),
    );
  });

  it('ACC-61: the member tombstone (User) is kept, and the sign-in rows are purged', () => {
    expect('keep' in USER_DATA_REGISTRY.User!).toBe(true);
    for (const model of ['Identity', 'Session', 'Consent', 'Photo', 'File']) {
      expect(USER_DATA_REGISTRY[model]).toEqual({ purge: 'users/services/account-purge.service.ts' });
    }
  });

  it('ACC-70, ACC-74: ban-list and underage hashes outlive the purge', () => {
    expect('keep' in USER_DATA_REGISTRY.BanEntry!).toBe(true);
    expect('keep' in USER_DATA_REGISTRY.UnderageBlock!).toBe(true);
  });
});
