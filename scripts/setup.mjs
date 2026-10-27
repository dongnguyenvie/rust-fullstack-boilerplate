import { execSync } from 'node:child_process';
import { existsSync, copyFileSync, readFileSync } from 'node:fs';

const run = (cmd) => execSync(cmd, { stdio: 'inherit' });
const log = (msg) => console.log(msg);

log('=== Heart Flint Local Setup ===\n');

// ── pnpm version (ENG-557) ──────────────────────────────────────
// A different pnpm rewrites pnpm-lock.yaml on install. `packageManager` names the version; with
// corepack enabled pnpm switches to it by itself, so a mismatch means corepack is off.
const wanted = JSON.parse(readFileSync('package.json', 'utf8')).packageManager?.match(/^pnpm@([\w.-]+)/)?.[1];
if (wanted && !process.env.HF_SKIP_PM_CHECK) {
  const have = execSync('pnpm --version', { encoding: 'utf8' }).trim();
  if (have !== wanted) {
    console.error(`[!] pnpm ${have} is running, but package.json "packageManager" pins pnpm ${wanted}.`);
    console.error(
      '    A different pnpm rewrites pnpm-lock.yaml. Run `corepack enable` (once per machine; it ships with',
    );
    console.error('    Node) and rerun `pnpm run setup`. To go on anyway, set HF_SKIP_PM_CHECK=1.');
    process.exit(1);
  }
  log(`[=] pnpm ${have} matches packageManager\n`);
}

// ── Copy .env files ─────────────────────────────────────────────
const envFiles = [
  ['apps/api/.env.example', 'apps/api/.env'],
  ['apps/web/.env.example', 'apps/web/.env'],
  ['apps/mobile/.env.example', 'apps/mobile/.env'],
];

for (const [template, target] of envFiles) {
  if (!existsSync(template)) continue;
  if (!existsSync(target)) {
    copyFileSync(template, target);
    log(`[+] Created ${target} from template`);
  } else {
    log(`[=] ${target} already exists, skipping`);
  }
}

log('');

// ── Start Docker services ───────────────────────────────────────
log('[*] Starting Docker services (PostgreSQL + Redis + Mailpit)...');
run('docker compose -f docker-compose.dev.yml up -d');
log('[+] Docker services running\n');

// ── Install dependencies ────────────────────────────────────────
log('[*] Installing dependencies...');
run('pnpm install');
log('[+] Dependencies installed\n');

// ── Generated code (ENG-545) ────────────────────────────────────
log('[*] Generating code (core + email dist, Prisma client, schema.gql, web + mobile codegen)...');
run('pnpm generate');
log('[+] Generated code in place\n');

// ── Sync the database schema ────────────────────────────────────
log('[*] Applying migrations...');
run('pnpm --filter api db:deploy');
run('pnpm --filter api seed');
log('[+] Database schema in sync\n');

// ── Agent skills ────────────────────────────────────────────────
log('[*] Linking agent skills (task-plan, task-run, task-coordinate) into .claude/ and .agents/...');
run('pnpm skills:link');
log('[+] Skills linked\n');

// ── Done ────────────────────────────────────────────────────────
log('=== Setup Complete ===');
log('');
log('  Start dev:      pnpm dev');
log('  API:            http://localhost:7001');
log('  GraphiQL:       http://localhost:7001/graphql-ui');
log('  Web:            http://localhost:3001');
log('  Spec hub:       http://localhost:3002 (task board: /tasks)');
log(
  '  Storage:        shared MinIO, set S3_ACCESS_KEY_ID / S3_SECRET_ACCESS_KEY / S3_KEY_PREFIX in apps/api/.env',
);
log('');
