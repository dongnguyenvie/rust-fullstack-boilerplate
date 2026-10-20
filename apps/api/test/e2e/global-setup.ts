// Jest `globalSetup` (ENG-450): throwaway Postgres + Redis, migrations, seed.
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { E2E_PG_PORT, E2E_REDIS_PORT, e2eEnv } from './env';

const API_DIR = join(__dirname, '..', '..');
const COMPOSE = ['compose', '-f', join(__dirname, 'compose.yml')];

function run(command: string, args: string[], env: NodeJS.ProcessEnv = process.env) {
  execFileSync(command, args, { cwd: API_DIR, env, stdio: 'inherit' });
}

export default async function globalSetup() {
  const env = {
    ...process.env,
    ...e2eEnv(),
    E2E_PG_PORT: String(E2E_PG_PORT),
    E2E_REDIS_PORT: String(E2E_REDIS_PORT),
  };
  // A leftover stack of a crashed run is replaced; this project name is ours alone (never the dev stack).
  run('docker', [...COMPOSE, 'down', '-v', '--remove-orphans'], env);
  run('docker', [...COMPOSE, 'up', '-d', '--wait'], env);

  run(join(API_DIR, 'node_modules', '.bin', 'prisma'), ['migrate', 'deploy'], env);
  run(
    join(API_DIR, 'node_modules', '.bin', 'ts-node'),
    ['-r', 'tsconfig-paths/register', 'prisma/seed.ts'],
    env,
  );
}
