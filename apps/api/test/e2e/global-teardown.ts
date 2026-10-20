// Jest `globalTeardown` (ENG-450). E2E_KEEP=1 leaves the containers up for debugging.
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

export default async function globalTeardown() {
  if (process.env.E2E_KEEP === '1') return;
  execFileSync(
    'docker',
    ['compose', '-f', join(__dirname, 'compose.yml'), 'down', '-v', '--remove-orphans'],
    {
      cwd: join(__dirname, '..', '..'),
      stdio: 'inherit',
    },
  );
}
