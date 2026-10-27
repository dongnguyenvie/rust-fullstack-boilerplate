#!/usr/bin/env node
/**
 * `pnpm gen:check` (ENG-516): proves every `pnpm gen` target still writes code that passes the gates.
 *
 * 1. Makes a throwaway git worktree of HEAD in the OS temp dir and copies the working tree's
 *    uncommitted changes into it (tracked diffs and untracked files), so the check covers the
 *    templates as they are now. Your checkout is never written to.
 * 2. Installs and builds there (`pnpm install --frozen-lockfile --prefer-offline`, core, email, Prisma).
 * 3. Generates one sample of every target (module `samples`, enum `SampleKind`, hooks and
 *    composables over the sample documents, …), reruns each to show it adds nothing twice,
 *    regenerates the schema and both codegens, and has a screen call the sample hooks.
 * 4. Runs the gates the samples touch, then removes the worktree (`--keep` leaves it for a look).
 *
 * It takes minutes, so it is not part of `typecheck:all`: run it after changing a generator
 * template, a structure gate or a rule a template follows (ENG-516).
 */
import { spawnSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const keep = process.argv.includes('--keep');

/** One sample per target, in dependency order (the API operations exist before the client documents). */
const SAMPLES = [
  ['core:enum', 'SampleKind', '--values', 'ALPHA,BETA', '--area', 'sample'],
  ['api:module', 'samples'],
  ['api:module', 'sample-notes', '--no-model'],
  ['api:operation', 'samples', 'createSample', '--mutation'],
  ['api:operation', 'samples', 'sample'],
  ['api:operation', 'samples', 'sampleSettings', '--no-input'],
  ['api:operation', 'samples', 'mySamples', '--paged'],
  ['api:operation', 'samples', 'adminSamples', '--admin', '--paged', '--permission', 'SUPPORT_READ'],
  ['api:service', 'samples', 'sample-stats'],
  ['api:operation', 'samples', 'sampleStats', '--service', 'sample-stats'],
  // Jobs (ENG-482..486): an existing lane with the service in another module, a new lane, a schedule.
  ['api:job', 'matches', 'sample-refresh', '--service', 'samples', '--module', 'samples'],
  ['api:job', 'samples', 'send-digest', '--service', 'sample-stats'],
  ['api:job', 'samples', 'nightly-recount', '--service', 'sample-stats', '--cron', '0 3 * * *'],
  ['api:event', 'samples', 'created', '--listen', 'samples'],
  ['api:port', 'sample-checker', '--area', 'samples', '--bind', 'samples'],
  ['web:feature', 'samples'],
  ['web:page', 'app/samples', '--layout', 'app', '--feature', 'samples'],
  ['web:admin-page', 'samples', '--permission', 'SUPPORT_READ', '--icon', 'FileText'],
  ['mobile:feature', 'samples'],
  ['mobile:screen', 'samples'],
  ['mobile:screen', 'samples/[sampleId]'],
];
/** Need `apps/api/schema.gql` with the sample operations (written by `check:dto`). */
const CLIENT_SAMPLES = [
  ['web:graphql', 'createSample'],
  ['web:graphql', 'adminSamples'],
  ['web:graphql', 'sample', '--module', 'samples'],
  ['web:graphql', 'mySamples'],
  ['mobile:graphql', 'sample'],
  ['mobile:graphql', 'createSample'],
  ['mobile:graphql', 'mySamples', '--module', 'samples'],
];
/**
 * Hooks and composables over those documents: query, page, mutation, subscription (`MatchCreated`, an
 * existing document: every API subscription already has one), none. The web ones run every web sample
 * document, so `check:graphql` keeps its unused-document rule.
 */
const HOOK_SAMPLES = [
  ['mobile:hook', 'samples', 'use-sample-detail', '--operation', 'Sample'],
  ['mobile:hook', 'samples', 'use-create-sample', '--operation', 'CreateSample'],
  ['mobile:hook', 'samples', 'use-my-samples', '--operation', 'MySamples'],
  ['mobile:hook', 'samples', 'use-sample-matches', '--operation', 'MatchCreated'],
  ['mobile:hook', 'samples', 'use-sample-draft'],
  ['web:composable', 'samples', 'use-sample', '--operation', 'Sample'],
  ['web:composable', 'samples', 'use-sample-lookup', '--operation', 'Sample', '--get'],
  ['web:composable', 'samples', 'use-create-sample', '--operation', 'CreateSample', '--export'],
  ['web:composable', 'samples', 'use-my-samples', '--operation', 'MySamples'],
  ['web:composable', 'samples', 'use-sample-matches', '--operation', 'MatchCreated'],
  ['web:composable', 'samples', 'use-sample-draft'],
  ['web:composable', 'admin-samples', 'use-admin-samples', '--operation', 'AdminSamples'],
];
/** Dry runs whose plan must name a file: what cannot be written without clashing with real code. */
const DRY_SAMPLES = [
  // A subscription document: the API's subscriptions all have client documents, and names are unique.
  [['web:graphql', 'matchCreated', '--module', 'samples'], /samples\/subscriptions\.graphql/],
  [['mobile:graphql', 'matchCreated', '--module', 'samples'], /samples\/subscriptions\.graphql/],
  // A mobile barrel entry: knip would fail on it, since only another feature may import it.
  [['mobile:hook', 'samples', 'use-sample-export', '--export'], /modified \(dry run\): .*samples\/index\.ts/],
];
/** Files the samples must have written (beyond what the gates already compile). */
const EXPECTED_FILES = [
  'apps/api/src/modules/samples/samples.errors.ts',
  'apps/api/src/modules/sample-notes/sample-notes.errors.ts',
  'apps/api/src/modules/sample-notes/dtos/.gitkeep',
];
/** The mobile hooks a screen calls, so knip (`lint:unused`) sees them used, as an author would. */
const MOBILE_HOOK_USE = {
  file: 'apps/mobile/src/features/samples/screens/samples-screen.tsx',
  imports: [
    "import { useCreateSample } from '../hooks/use-create-sample';",
    "import { useMySamples } from '../hooks/use-my-samples';",
    "import { useSampleDetail } from '../hooks/use-sample-detail';",
    "import { useSampleDraft } from '../hooks/use-sample-draft';",
    "import { useSampleMatches } from '../hooks/use-sample-matches';",
  ],
  calls: [
    "  void [useSampleDetail({ id: 'sample' }), useCreateSample(), useMySamples(), useSampleDraft()];",
    '  useSampleMatches(() => undefined);',
  ],
};

const GATES = [
  ['names', 'pnpm', 'lint:names'],
  ['format', 'pnpm', 'format:check'],
  ['graphql layout (web)', 'node', 'scripts/check-web-graphql.mjs'],
  ['graphql layout (mobile)', 'node', 'apps/mobile/scripts/check-graphql.mjs'],
  ['web structure', 'pnpm', 'check:web-structure'],
  ['i18n (web + mobile)', 'pnpm', 'check:i18n'],
  ['api typecheck', 'pnpm', '--filter', 'api', 'typecheck'],
  ['api structure', 'pnpm', '--filter', 'api', 'check:structure'],
  ['api boot', 'pnpm', '--filter', 'api', 'check:boot'],
  ['api user data', 'pnpm', '--filter', 'api', 'check:user-data'],
  ['web typecheck', 'pnpm', '--filter', 'web', 'check-types'],
  ['mobile structure', 'pnpm', '--filter', 'mobile', 'check:structure'],
  ['mobile unused', 'pnpm', '--filter', 'mobile', 'lint:unused'],
  ['mobile typecheck', 'pnpm', '--filter', 'mobile', 'typecheck'],
];

const results = [];
const t0 = Date.now();
const secs = (since) => `${((Date.now() - since) / 1000).toFixed(0)}s`;

/** On Windows `pnpm` is a `.cmd` shim that only starts through a shell (ENG-556); `node` and `git` are real executables. */
const needsShell = (cmd) => process.platform === 'win32' && cmd === 'pnpm';

function sh(cwd, cmd, args, { input } = {}) {
  return spawnSync(cmd, args, {
    shell: needsShell(cmd),
    cwd,
    encoding: 'utf8',
    input,
    maxBuffer: 256 * 1024 * 1024,
    env: process.env,
  });
}

/** Runs a step, prints ✓ / ✗ with its time, and keeps the output tail of a failure. */
function step(label, cwd, cmd, args, { record = true } = {}) {
  const start = Date.now();
  const tty = process.stdout.isTTY;
  if (tty) process.stdout.write(`  … ${label}`);
  const res = sh(cwd, cmd, args);
  const ok = res.status === 0;
  process.stdout.write(`${tty ? '\r\x1b[K' : ''}  ${ok ? '✓' : '✗'} ${label} (${secs(start)})\n`);
  if (!ok) {
    const tail = `${res.stdout ?? ''}${res.stderr ?? ''}`.trim().split('\n').slice(-25).join('\n');
    console.log(tail.replace(/^/gm, '      '));
  }
  if (record) results.push({ label, ok });
  return { ok, out: `${res.stdout ?? ''}${res.stderr ?? ''}` };
}

function git(args, opts) {
  const res = sh(REPO_ROOT, 'git', args, opts);
  if (res.status !== 0) throw new Error(`git ${args.join(' ')}: ${res.stderr.trim()}`);
  return res.stdout;
}

const dir = mkdtempSync(join(tmpdir(), 'hf-gen-check-'));
let added = false;
function cleanup() {
  if (!added) return rmSync(dir, { recursive: true, force: true });
  if (keep)
    return console.log(`\nkept the worktree: ${dir}\nremove it with: git worktree remove --force ${dir}`);
  sh(REPO_ROOT, 'git', ['worktree', 'remove', '--force', dir]);
  rmSync(dir, { recursive: true, force: true });
  sh(REPO_ROOT, 'git', ['worktree', 'prune']);
  console.log(`\ncleanup: removed the worktree ${dir}`);
}
process.on('SIGINT', () => {
  cleanup();
  process.exit(130);
});

try {
  console.log(`gen:check: throwaway worktree ${dir}`);
  git(['worktree', 'add', '--detach', '--quiet', dir, 'HEAD']);
  added = true;

  // Uncommitted state: tracked changes as a binary diff, untracked (not ignored) files copied.
  const diff = git(['diff', 'HEAD', '--binary']);
  if (diff.trim()) {
    const res = sh(dir, 'git', ['apply', '--whitespace=nowarn', '-'], { input: diff });
    if (res.status !== 0) throw new Error(`could not apply the working-tree diff: ${res.stderr.trim()}`);
  }
  const untracked = git(['ls-files', '--others', '--exclude-standard', '-z']).split('\0').filter(Boolean);
  for (const rel of untracked) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    copyFileSync(join(REPO_ROOT, rel), join(dir, rel));
  }
  console.log(
    `  copied the working tree's changes (${diff.trim() ? 'tracked diff, ' : ''}${untracked.length} untracked files)`,
  );

  console.log('\nsetup');
  const setup = [
    ['install', 'pnpm', ['install', '--frozen-lockfile', '--prefer-offline', '--reporter=silent']],
    ['build @repo/core', 'pnpm', ['--filter', '@repo/core', 'build']],
    ['build @repo/email', 'pnpm', ['--filter', '@repo/email', 'build']],
  ];
  for (const [label, cmd, args] of setup)
    if (!step(label, dir, cmd, args, { record: false }).ok) throw new Error(`setup failed: ${label}`);

  console.log('\ngenerate (one sample per target)');
  const gen = (args) => step(`gen ${args.join(' ')}`, dir, 'node', ['scripts/gen/index.mjs', ...args]);
  // ENG-511: a second run of each sample changes nothing. It runs right after its batch, as an author
  // would rerun a target; a refusal ("already exists") is fine, a crash or any written file is not.
  const rerun = (batch) => {
    const start = Date.now();
    const before = results.filter((r) => !r.ok).length;
    for (const args of batch) {
      const res = sh(dir, 'node', ['scripts/gen/index.mjs', ...args]);
      const out = `${res.stdout ?? ''}${res.stderr ?? ''}`;
      const changed = /^(created|modified|removed)/m.test(out);
      const ok = !changed && (res.status === 0 || (res.status === 1 && /^gen: /m.test(out)));
      results.push({ label: `idempotent: gen ${args.join(' ')}`, ok });
      if (!ok) {
        console.log(`  ✗ rerun gen ${args.join(' ')} changed something or crashed`);
        console.log(out.trim().replace(/^/gm, '      '));
      }
    }
    const failed = results.filter((r) => !r.ok).length - before;
    console.log(
      `  ${failed ? '✗' : '✓'} rerun of ${batch.length} samples: ${failed ? `${failed} changed something` : 'nothing changed'} (${secs(start)})`,
    );
  };
  for (const args of SAMPLES) gen(args);
  rerun(SAMPLES);
  for (const [label, args] of [
    ['build @repo/core (SampleKind, SampleErrorCode)', ['--filter', '@repo/core', 'build']],
    ['prisma:generate (Sample)', ['--filter', 'api', 'prisma:generate']],
  ])
    step(label, dir, 'pnpm', args);
  step('check:dto (writes schema.gql with the sample operations)', dir, 'pnpm', ['check:dto']);
  for (const args of CLIENT_SAMPLES) gen(args);
  rerun(CLIENT_SAMPLES);
  for (const args of HOOK_SAMPLES) gen(args);
  rerun(HOOK_SAMPLES);
  for (const [args, expected] of DRY_SAMPLES) {
    const res = sh(dir, 'node', ['scripts/gen/index.mjs', ...args, '--dry']);
    const ok = res.status === 0 && expected.test(res.stdout);
    results.push({ label: `dry: gen ${args.join(' ')}`, ok });
    console.log(`  ${ok ? '✓' : '✗'} dry gen ${args.join(' ')}`);
    if (!ok) console.log(`${res.stdout}${res.stderr}`.trim().replace(/^/gm, '      '));
  }
  for (const rel of EXPECTED_FILES) {
    const ok = existsSync(join(dir, rel));
    results.push({ label: `written: ${rel}`, ok });
    if (!ok) console.log(`  ✗ ${rel} was not written`);
  }
  step('web codegen', join(dir, 'apps/web'), 'pnpm', ['exec', 'graphql-codegen', '--config', 'codegen.ts']);
  step('mobile codegen', join(dir, 'apps/mobile'), 'pnpm', ['exec', 'graphql-codegen']);

  // The author's next step: a screen calls the hooks (knip fails on an unused file or export).
  const screen = join(dir, MOBILE_HOOK_USE.file);
  const text = readFileSync(screen, 'utf8');
  const lastImport = text.lastIndexOf('\nimport ');
  const importEnd = text.indexOf('\n', lastImport + 1);
  const withImports = `${text.slice(0, importEnd + 1)}${MOBILE_HOOK_USE.imports.join('\n')}\n${text.slice(importEnd + 1)}`;
  const anchor = '  const { t } = useTranslation();\n';
  if (!withImports.includes(anchor)) throw new Error(`no "${anchor.trim()}" in ${MOBILE_HOOK_USE.file}`);
  writeFileSync(screen, withImports.replace(anchor, `${anchor}${MOBILE_HOOK_USE.calls.join('\n')}\n`));
  step('use the sample hooks in SamplesScreen', dir, process.execPath, [
    join(dir, 'node_modules', 'prettier', 'bin', 'prettier.cjs'),
    '--write',
    '--log-level',
    'warn',
    MOBILE_HOOK_USE.file,
  ]);

  console.log('\ngates');
  for (const [label, cmd, ...args] of GATES) step(label, dir, cmd, args);
} catch (error) {
  results.push({ label: String(error.message ?? error), ok: false });
  console.error(`\n✗ ${error.message ?? error}`);
} finally {
  cleanup();
}

const failed = results.filter((r) => !r.ok);
console.log(
  `\ngen:check ${failed.length ? 'FAILED' : 'passed'}: ${results.length - failed.length}/${results.length} steps in ${secs(t0)}` +
    (failed.length ? `\n  failed: ${failed.map((f) => f.label).join(', ')}` : ''),
);
process.exit(failed.length ? 1 : 0);
