import { execSync } from 'node:child_process';
import { existsSync, copyFileSync } from 'node:fs';

const run = (cmd) => execSync(cmd, { stdio: 'inherit' });
const log = (msg) => console.log(msg);

log('=== Heart Flint Local Setup ===\n');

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

// ── Sync the database schema ────────────────────────────────────
// MVP phase: no migrations yet, the schema is pushed straight from prisma/schema.
log('[*] Generating Prisma client and pushing the schema...');
run('pnpm --filter api prisma:generate');
run('pnpm --filter api exec prisma db push');
log('[+] Database schema in sync\n');

// ── Done ────────────────────────────────────────────────────────
log('=== Setup Complete ===');
log('');
log('  Start dev:      pnpm dev');
log('  API:            http://localhost:7001');
log('  GraphiQL:       http://localhost:7001/graphql-ui');
log('  Web:            http://localhost:3001');
log('  Spec hub:       http://localhost:3002');
log('  Storage:        shared MinIO, set S3_ACCESS_KEY_ID / S3_SECRET_ACCESS_KEY / S3_KEY_PREFIX in apps/api/.env');
log('');
