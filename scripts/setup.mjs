import { execSync } from 'node:child_process';
import { existsSync, copyFileSync, readFileSync } from 'node:fs';

const run = (cmd, opts = {}) => execSync(cmd, { stdio: 'inherit', ...opts });
const log = (msg) => console.log(msg);

log('=== Boilerplate Local Setup ===\n');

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

/** apps/api/.env under the process env: the Go API, goose and the seed read only their env. */
function apiEnv() {
  const env = {};
  for (const line of readFileSync('apps/api/.env', 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m) env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
  return { ...env, ...process.env };
}

// ── Start Docker services ───────────────────────────────────────
log('[*] Starting Docker services (PostgreSQL + Redis + Mailpit)...');
run('docker compose -f docker-compose.dev.yml up -d');
log('[+] Docker services running\n');

// ── Install dependencies ────────────────────────────────────────
log('[*] Installing dependencies...');
run('pnpm install');
log('[+] Dependencies installed\n');

// ── Generated code (ENG-545) ────────────────────────────────────
// Needs Go (apps/api/go.mod) for `pnpm --filter api openapi`; no database.
log(
  '[*] Generating code (core + email dist, Go mail templates, openapi.yaml, web + mobile Orval clients)...',
);
run('pnpm generate');
log('[+] Generated code in place\n');

// ── Sync the database schema ────────────────────────────────────
log('[*] Applying migrations (goose) and seeding (Go)...');
run('pnpm --filter api db:migrate', { env: apiEnv() });
run('pnpm --filter api seed', { env: apiEnv() });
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
log('  API docs:       http://localhost:7001/docs (OpenAPI at /openapi.yaml)');
log('  Web:            http://localhost:3001');
log('  Spec hub:       http://localhost:3002 (task board: /tasks)');
log(
  '  Storage:        shared MinIO, set S3_ACCESS_KEY_ID / S3_SECRET_ACCESS_KEY / S3_KEY_PREFIX in apps/api/.env',
);
log('');
