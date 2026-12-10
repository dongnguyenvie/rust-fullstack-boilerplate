#!/usr/bin/env node
// `pnpm --filter rust-api dev` (through `pnpm dev`, the `dev` task of turbo): `rb_bin_api` without
// its workers, and `rb_bin_worker` beside it (ENG-584). Every line of a process is prefixed with
// its name; when one stops, the other stops.
//
// Two processes share jobs and realtime only through Redis, so while REDIS_URL (default
// redis://localhost:6379/0, the one of docker-compose.dev.yml) answers, both run on the redis
// drivers (QUEUE_DRIVER=postgres is kept). Without Redis, the API alone runs its own workers.
// JOBS_WORKERS=off always starts both, on the drivers as configured.

import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { connect } from 'node:net';
import { dirname, join } from 'node:path';
import { parseEnv } from 'node:util';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));

// The variables as the binaries read them: the `.env` of this folder under the process environment
// (rb_kernel_config::Vars). The file is read here and never loaded into the environment, so the
// processes keep reading it themselves.
const dotenv = join(root, '.env');
const vars = {
  ...(existsSync(dotenv) ? parseEnv(readFileSync(dotenv, 'utf8')) : {}),
  ...process.env,
};

/** Whether something accepts a connection at the host and port of `url` within a second. */
function answers(url) {
  const { hostname, port } = new URL(url);
  return new Promise((resolve) => {
    const socket = connect({ host: hostname.replace(/^\[|\]$/g, ''), port: Number(port || 6379) });
    const done = (ok) => {
      socket.destroy();
      resolve(ok);
    };
    socket.setTimeout(1000, () => done(false));
    socket.once('connect', () => done(true));
    socket.once('error', () => done(false));
  });
}

const redisUrl = vars.REDIS_URL || 'redis://localhost:6379/0';
const env = { ...process.env };
let split = vars.JOBS_WORKERS?.toLowerCase() === 'off';
if (!split) {
  split = await answers(redisUrl);
  if (split) {
    Object.assign(env, {
      REDIS_URL: redisUrl,
      CACHE_DRIVER: 'redis',
      PUBSUB_DRIVER: 'redis',
      QUEUE_DRIVER: vars.QUEUE_DRIVER?.toLowerCase() === 'postgres' ? 'postgres' : 'redis',
    });
  } else {
    process.stderr.write(
      'dev: Redis does not answer, so the API runs the workers itself. For a separate worker: ' +
        'docker compose -f docker-compose.dev.yml up -d redis\n',
    );
  }
}
const commands = split
  ? [
      ['api', ['run', '-p', 'rb_bin_api', '--', '--worker=false']],
      ['worker', ['run', '-p', 'rb_bin_worker']],
    ]
  : [['api', ['run', '-p', 'rb_bin_api']]];

/** Writes every line of `from` to `to` with the name in front; a last one without a newline too. */
function prefix(from, to, name) {
  let line = '';
  from.setEncoding('utf8');
  from.on('data', (chunk) => {
    const lines = (line + chunk).split('\n');
    line = lines.pop();
    for (const l of lines) to.write(`[${name}] ${l}\n`);
  });
  from.on('end', () => {
    if (line) to.write(`[${name}] ${line}\n`);
  });
}

const children = commands.map(([name, args]) => {
  const child = spawn('cargo', args, {
    cwd: root,
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  prefix(child.stdout, process.stdout, name);
  prefix(child.stderr, process.stderr, name);
  return child;
});

// `close`: the process has ended and its last lines are read. A process that ends takes the
// others with it, and its status is the status of `dev` (a signal is 128 + its number).
const ended = children.map(
  (child) =>
    new Promise((resolve) => {
      child.once('error', (error) => {
        process.stderr.write(`cargo: ${error.message}\n`);
        resolve(1);
      });
      child.once('close', (code, signal) =>
        resolve(code ?? { SIGHUP: 129, SIGINT: 130, SIGKILL: 137, SIGTERM: 143 }[signal] ?? 1),
      );
    }),
);
for (const signal of ['SIGINT', 'SIGTERM']) {
  // The processes shut down on SIGTERM and Ctrl-C (ENG-575); `dev` exits once they have.
  process.on(signal, () => {
    for (const child of children) child.kill(signal);
  });
}
process.exitCode = await Promise.race(ended);
for (const child of children) {
  if (child.exitCode === null && child.signalCode === null) child.kill('SIGTERM');
}
await Promise.all(ended);
