#!/usr/bin/env node
/**
 * Tasks in the repo instead of an issue tracker (packages/repo-skills/README.md).
 *
 *   pnpm task <command> [args…] [flags]     pnpm task --help
 *
 * Plans and phases are markdown files in `tasksDir` (tasks.config.json); the spec hub shows them as
 * a kanban at /tasks. This script never commits or pushes: the caller does.
 */
import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { basename, join, relative } from 'node:path';
import {
  AREAS,
  BRAINSTORM,
  CLOSED,
  DEFAULT_MODEL,
  MODELS,
  PREFIX,
  PRIORITIES,
  REPO_ROOT,
  STATUSES,
  TASKS_DIR,
  TaskError,
  findTask,
  formatId,
  formatValue,
  loadPlans,
  nextPlanNumber,
  parseId,
  phaseFileName,
  planDirName,
  planStatus,
  renderTemplate,
  setField,
  slugify,
  stamp,
  today,
  updateFields,
  withoutId,
} from './lib/tasks.mjs';

const BOOLEAN = new Set(['help', 'all', 'json', 'ids', 'dry']);

function parseArgs(argv) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith('--')) {
      positional.push(arg);
      continue;
    }
    const [key, inline] = arg.slice(2).split(/=(.*)/s, 2);
    if (BOOLEAN.has(key)) flags[key] = true;
    else if (inline !== undefined) flags[key] = inline;
    else if (i + 1 < argv.length) flags[key] = argv[++i];
    else throw new TaskError(`--${key} needs a value`);
  }
  return { positional, flags };
}

const list = (value) =>
  value === undefined || value === ''
    ? []
    : String(value)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

function oneOf(value, allowed, name) {
  if (!allowed.includes(value))
    throw new TaskError(`${name} must be one of ${allowed.join(', ')} (got "${value}")`);
  return value;
}

function git(cmd) {
  try {
    return execSync(`git ${cmd}`, { cwd: REPO_ROOT, stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim();
  } catch {
    return '';
  }
}

const rel = (path) => relative(REPO_ROOT, path);

function appendLog(task, line) {
  let raw = task.raw.replace(/\s*$/, '\n');
  if (!/^## Log\s*$/m.test(raw)) raw += '\n## Log\n';
  if (raw.endsWith('## Log\n')) raw += '\n';
  raw += `- ${today()} ${line}\n`;
  writeFileSync(task.path, raw);
  task.raw = raw;
}

// ── Commands ────────────────────────────────────────────────────────────────

function cmdNew({ positional, flags }) {
  const title = positional.join(' ').trim();
  if (!title)
    throw new TaskError('usage: pnpm task new "<title>" [--slug s] [--priority P2] [--specs MAT-61,MAT-62]');
  const { plans } = loadPlans();
  const number = flags.number ? parseId(flags.number).plan : nextPlanNumber(plans);
  const slug = flags.slug ? slugify(flags.slug) : slugify(title);
  const dirName = planDirName(number, stamp(), slug);
  const dir = join(TASKS_DIR, dirName);
  if (existsSync(dir)) throw new TaskError(`${rel(dir)} already exists`);

  const id = formatId(number);
  const content = renderTemplate('plan.md', {
    id,
    title,
    fullTitle: formatValue(`${id} ${title}`),
    priority: oneOf(flags.priority ?? 'P2', PRIORITIES, '--priority'),
    owner: flags.owner ?? '',
    specs: `[${list(flags.specs).join(', ')}]`,
    created: today(),
    order: number,
  });
  if (flags.dry) return console.log(`would create ${rel(dir)}/plan.md\n\n${content}`);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'plan.md'), content);
  console.log(`${id}  ${rel(dir)}/plan.md`);
  console.log(`\nnext:
  fill plan.md, then add phases:  pnpm task phase ${id} "<title>" --area api
  claim the number:               git add ${rel(dir)} && git commit -m "tasks: ${id} ${title}", then sync`);
}

/** Write a phase file from `template` and list it in plan.md; shared by `phase` and `fix`. */
function createPhase(plan, title, flags, template = 'phase.md', extra = {}) {
  const index = plan.phases.reduce((max, p) => Math.max(max, p.index), 0) + 1;
  const file = phaseFileName(index, flags.slug ? slugify(flags.slug) : slugify(title));
  const id = formatId(plan.number, index);
  const blockedBy = list(flags['blocked-by']).map((b) => {
    const { plan: n, phase } = parseId(b);
    return formatId(n, phase);
  });
  const model = oneOf(flags.model ?? DEFAULT_MODEL, MODELS, '--model');
  const brainstorm = oneOf(flags.brainstorm ?? 'no', BRAINSTORM, '--brainstorm');
  const content = renderTemplate(template, {
    id,
    title,
    fullTitle: formatValue(`${id} ${title}`),
    plan: plan.id,
    area: oneOf(flags.area, AREAS, '--area'),
    model,
    brainstorm,
    priority: oneOf(flags.priority ?? plan.data.priority ?? 'P2', PRIORITIES, '--priority'),
    owner: flags.owner ?? '',
    blockedBy: `[${blockedBy.join(', ')}]`,
    specs: `[${(flags.specs ? list(flags.specs) : (plan.data.specs ?? [])).join(', ')}]`,
    created: today(),
    order: index,
    ...extra,
  });
  const path = join(plan.dir, file);
  if (flags.dry) {
    console.log(`would create ${rel(path)}\n\n${content}`);
    return null;
  }
  writeFileSync(path, content);

  // The plan's phase list is written once per phase, by whoever plans; statuses stay in the phases.
  const row = `| [${id}](./${file.replace(/\.md$/, '')}) | ${title} | ${flags.area} | ${model} | ${brainstorm} | ${blockedBy.join(', ') || '—'} |`;
  const marker = '<!-- phases:end -->';
  if (plan.raw.includes(marker)) {
    plan.raw = plan.raw.replace(marker, `${row}\n${marker}`);
    writeFileSync(plan.path, plan.raw);
  } else {
    console.warn(`warn: ${plan.rel} has no ${marker}; add the row by hand:\n  ${row}`);
  }
  console.log(`${id}  ${rel(path)}`);
  return { id, path };
}

function cmdPhase({ positional, flags }) {
  const [planIdText, ...words] = positional;
  const title = words.join(' ').trim();
  if (!planIdText || !title || !flags.area) {
    throw new TaskError(
      `usage: pnpm task phase ${PREFIX}-12 "<title>" --area api|web|mobile|… [--model sonnet] [--brainstorm no] [--slug s] [--priority P1] [--blocked-by ${PREFIX}-12.1] [--owner name]`,
    );
  }
  const plan = findTask(loadPlans().plans, planIdText);
  if (plan.kind !== 'plan') throw new TaskError(`${planIdText} is a phase; pass the plan id`);
  createPhase(plan, title, flags);
}

/**
 * A bug the test phase found in implementation code becomes its own fix phase: the test worker
 * does not fix it. The fix phase runs fast checks only; the test phase is blocked by it and
 * reruns the failing tests once every fix is done.
 */
function cmdFix({ positional, flags }) {
  const [testIdText, ...words] = positional;
  const what = words.join(' ').trim();
  if (!testIdText || !what || !flags.area) {
    throw new TaskError(
      `usage: pnpm task fix ${PREFIX}-12.5 "<wrong behaviour>" --area api [--model haiku|sonnet|opus] [--test "<failing test>"] [--expected "…"] [--actual "…"]`,
    );
  }
  const testPhase = findTask(loadPlans().plans, testIdText);
  if (testPhase.kind !== 'phase')
    throw new TaskError(`${testIdText} is a plan; pass the test phase that found the bug`);
  if (testPhase.data.area !== 'test') console.warn(`warn: ${testPhase.id} is not an area: test phase`);
  const title = /^fix\b/i.test(what) ? what : `Fix: ${what}`;
  const created = createPhase(testPhase.plan, title, { ...flags, 'blocked-by': undefined }, 'fix.md', {
    fixes: testPhase.id,
    fixesLink: `./${basename(testPhase.path, '.md')}`,
    test: flags.test ?? '<!-- the failing test: file and name, or the command -->',
    expected: flags.expected ?? '<!-- what the spec / test expects -->',
    actual: flags.actual ?? '<!-- what happens instead (error, wrong value) -->',
  });
  if (!created) return;

  const blockedBy = [...new Set([...(testPhase.data.blocked_by ?? []), created.id])];
  updateFields(testPhase, { blocked_by: blockedBy });
  if (testPhase.data.status === 'blocked') {
    updateFields(testPhase, { updated: today() });
    appendLog(testPhase, `waiting for ${created.id} too`);
    console.log(`${testPhase.id}  blocked by ${blockedBy.join(', ')}`);
  } else {
    setStatus(testPhase, 'blocked', `waiting for ${created.id}`);
  }
}

function statusOf(task) {
  return task.kind === 'plan' ? planStatus(task) : task.data.status || 'todo';
}

function cmdList({ flags }) {
  const { plans } = loadPlans();
  const wantStatus = flags.status ? list(flags.status) : null;
  const rows = [];
  for (const plan of plans) {
    if (flags.plan && plan.number !== parseId(flags.plan).plan) continue;
    const pStatus = planStatus(plan);
    if (!flags.all && !flags.plan && CLOSED.has(pStatus)) continue;
    const phases = plan.phases.filter((ph) => {
      const s = ph.data.status || 'todo';
      if (wantStatus && !wantStatus.includes(s)) return false;
      if (!wantStatus && !flags.all && CLOSED.has(s)) return false;
      if (flags.owner && ph.data.owner !== flags.owner) return false;
      if (flags.area && ph.data.area !== flags.area) return false;
      return true;
    });
    const filtering = wantStatus || flags.owner || flags.area;
    if (filtering && phases.length === 0 && plan.phases.length > 0) continue;
    if (filtering && plan.phases.length === 0) {
      if (wantStatus && !wantStatus.includes(pStatus)) continue;
      if (flags.owner && plan.data.owner !== flags.owner) continue;
      if (flags.area) continue;
    }
    rows.push({ plan, pStatus, phases });
  }

  if (flags.json) {
    const json = rows.map(({ plan, pStatus, phases }) => ({
      id: plan.id,
      title: withoutId(plan.data.title),
      status: pStatus,
      priority: plan.data.priority,
      path: plan.rel,
      phases: phases.map((ph) => ({
        id: ph.id,
        title: withoutId(ph.data.title),
        status: ph.data.status || 'todo',
        area: ph.data.area,
        model: ph.data.model,
        brainstorm: ph.data.brainstorm,
        priority: ph.data.priority,
        owner: ph.data.owner || '',
        blockedBy: ph.data.blocked_by ?? [],
        path: ph.rel,
      })),
    }));
    return console.log(JSON.stringify(json, null, 2));
  }

  if (rows.length === 0)
    return console.log(
      flags.all ? 'no tasks yet: pnpm task new "<title>"' : 'nothing open (--all shows closed tasks)',
    );
  for (const { plan, pStatus, phases } of rows) {
    const done = plan.phases.filter((p) => CLOSED.has(p.data.status)).length;
    const progress = plan.phases.length ? ` ${done}/${plan.phases.length}` : '';
    console.log(
      `\n${plan.id.padEnd(8)} ${pStatus.padEnd(11)} ${plan.data.priority ?? ''}  ${withoutId(plan.data.title)}${progress}`,
    );
    for (const ph of phases) {
      const blocked = (ph.data.blocked_by ?? []).length ? `  ⟵ ${ph.data.blocked_by.join(', ')}` : '';
      const owner = ph.data.owner ? `  @${ph.data.owner}` : '';
      console.log(
        `  ${ph.id.padEnd(8)} ${(ph.data.status || 'todo').padEnd(11)} ${String(ph.data.area ?? '').padEnd(6)} ${String(ph.data.model ?? '').padEnd(6)} ${withoutId(ph.data.title)}${ph.data.brainstorm === 'yes' ? '  [brainstorm]' : ''}${owner}${blocked}`,
      );
    }
  }
}

function cmdShow({ positional }) {
  const task = findTask(loadPlans().plans, positional[0] ?? '');
  console.log(`${task.rel}  (${statusOf(task)})\n`);
  console.log(task.raw);
}

function cmdPath({ positional }) {
  console.log(findTask(loadPlans().plans, positional[0] ?? '').rel);
}

/** A plan with phases has no status of its own; moving it means moving a phase. */
function movable(task) {
  if (task.kind === 'plan' && task.phases.length > 0) {
    throw new TaskError(
      `${task.id} has phases; its status follows them. Move a phase (${task.phases[0].id}, …)`,
    );
  }
  return task;
}

function setStatus(task, status, note) {
  const from = task.data.status || 'todo';
  const fields = { status, updated: today() };
  if (status === 'in-progress' && !task.data.started) fields.started = today();
  if (status === 'done') fields.finished = today();
  updateFields(task, fields);
  const who = task.data.owner ? ` (${task.data.owner})` : '';
  appendLog(task, `${from} → ${status}${who}${note ? `: ${note}` : ''}`);
  console.log(`${task.id}  ${from} → ${status}  ${task.rel}`);
}

function cmdStart({ positional, flags }) {
  const { plans } = loadPlans();
  const task = movable(findTask(plans, positional[0] ?? ''));
  const open = (task.data.blocked_by ?? []).filter((b) => {
    try {
      return !CLOSED.has(statusOf(findTask(plans, b)));
    } catch {
      return true;
    }
  });
  if (open.length) console.warn(`warn: ${task.id} is blocked by ${open.join(', ')}, not done yet`);
  const owner = flags.owner ?? (task.data.owner || git('config user.name'));
  const branch = git('branch --show-current');
  updateFields(task, { owner, ...(branch ? { branch } : {}) });
  setStatus(task, 'in-progress', flags.note);
}

function cmdStatus({ positional, flags }) {
  const [idText, status] = positional;
  if (!idText || !status)
    throw new TaskError(`usage: pnpm task status ${PREFIX}-12.1 <${STATUSES.join('|')}> [--note "why"]`);
  const task = movable(findTask(loadPlans().plans, idText));
  setStatus(task, oneOf(status, STATUSES, 'status'), flags.note);
}

function cmdDone({ positional, flags }) {
  const task = movable(findTask(loadPlans().plans, positional[0] ?? ''));
  setStatus(task, 'done', flags.note);
}

const SETTABLE = {
  owner: (v) => v,
  priority: (v) => oneOf(v, PRIORITIES, 'priority'),
  area: (v) => oneOf(v, AREAS, 'area'),
  model: (v) => oneOf(v, MODELS, 'model'),
  brainstorm: (v) => oneOf(v, BRAINSTORM, 'brainstorm'),
  branch: (v) => v,
  blocked_by: (v) => list(v).map((b) => formatId(parseId(b).plan, parseId(b).phase)),
  specs: (v) => list(v),
};

function cmdSet({ positional }) {
  const [idText, ...pairs] = positional;
  if (!idText || pairs.length === 0) {
    throw new TaskError(
      `usage: pnpm task set ${PREFIX}-12.1 key=value … (keys: ${Object.keys(SETTABLE).join(', ')})`,
    );
  }
  const task = findTask(loadPlans().plans, idText);
  const fields = { updated: today() };
  for (const pair of pairs) {
    const [key, value = ''] = pair.split(/=(.*)/s, 2);
    if (!SETTABLE[key])
      throw new TaskError(`cannot set "${key}" (keys: ${Object.keys(SETTABLE).join(', ')})`);
    fields[key] = SETTABLE[key](value);
  }
  updateFields(task, fields);
  console.log(`${task.id}  ${pairs.join(' ')}  ${task.rel}`);
}

function cmdCheck({ flags }) {
  const { plans, stray } = loadPlans();
  const errors = [];
  const warnings = [];

  for (const s of stray) {
    errors.push(
      `${s}: not a plan folder (${PREFIX.toLowerCase()}-NNN-YYMMDD-HHMM-slug/plan.md) or phase file (phase-NN-slug.md)`,
    );
  }

  const byNumber = new Map();
  for (const plan of plans) byNumber.set(plan.number, [...(byNumber.get(plan.number) ?? []), plan]);
  for (const [number, group] of byNumber) {
    if (group.length < 2) continue;
    // The earliest stamp keeps the number; the others move.
    const [keep, ...move] = [...group].sort((a, b) => a.stamp.localeCompare(b.stamp));
    for (const m of move) {
      errors.push(
        `${formatId(number)} is used by ${keep.dirName} and ${m.dirName}; the later one moves: pnpm task renumber ${m.dirName}`,
      );
    }
  }

  if (!flags.ids) {
    const ids = new Set(plans.flatMap((p) => [p.id, ...p.phases.map((ph) => ph.id)]));
    for (const plan of plans) {
      const tasks = [plan, ...plan.phases];
      for (const t of tasks) {
        const d = t.data;
        if (d.id !== t.id) errors.push(`${t.rel}: id is "${d.id}", expected ${t.id} (from the path)`);
        if (!String(d.title ?? '').startsWith(`${t.id} `))
          errors.push(`${t.rel}: title must start with "${t.id} "`);
        if (d.priority && !PRIORITIES.includes(d.priority)) errors.push(`${t.rel}: priority "${d.priority}"`);
        if (t.kind === 'phase') {
          if (!STATUSES.includes(d.status))
            errors.push(`${t.rel}: status "${d.status}" (${STATUSES.join(', ')})`);
          if (!AREAS.includes(d.area)) errors.push(`${t.rel}: area "${d.area}" (${AREAS.join(', ')})`);
          if (!MODELS.includes(d.model)) errors.push(`${t.rel}: model "${d.model}" (${MODELS.join(', ')})`);
          if (!BRAINSTORM.includes(d.brainstorm))
            errors.push(`${t.rel}: brainstorm "${d.brainstorm}" (yes, no)`);
          if (d.plan !== plan.id) errors.push(`${t.rel}: plan is "${d.plan}", expected ${plan.id}`);
          for (const b of d.blocked_by ?? [])
            if (!ids.has(b)) errors.push(`${t.rel}: blocked_by ${b} does not exist`);
          if (d.fixes && !ids.has(d.fixes)) errors.push(`${t.rel}: fixes ${d.fixes} does not exist`);
          if (d.status === 'in-progress' && !d.owner) warnings.push(`${t.rel}: in progress with no owner`);
        } else if (plan.phases.length === 0 && d.status && !STATUSES.includes(d.status)) {
          errors.push(`${t.rel}: status "${d.status}"`);
        }
      }
    }
  }

  for (const w of warnings) console.warn(`warn: ${w}`);
  for (const e of errors) console.error(`error: ${e}`);
  if (errors.length) {
    console.error(`\ntask check: ${errors.length} error(s)`);
    process.exit(1);
  }
  const phases = plans.reduce((n, p) => n + p.phases.length, 0);
  console.log(`task check: ${plans.length} plan(s), ${phases} phase(s), ok`);
}

function cmdRenumber({ positional, flags }) {
  const target = (positional[0] ?? '').replace(/\/+$/, '').split('/').pop();
  if (!target) throw new TaskError('usage: pnpm task renumber <plan folder name> [--to N]');
  const { plans } = loadPlans();
  const plan = plans.find((p) => p.dirName === target);
  if (!plan) throw new TaskError(`no plan folder ${target} under ${rel(TASKS_DIR)}`);
  const to = flags.to ? parseId(flags.to).plan : nextPlanNumber(plans);
  if (plans.some((p) => p.number === to)) throw new TaskError(`${formatId(to)} is taken`);

  const from = plan.number;
  const swap = (text) =>
    String(text).replace(new RegExp(`\\b${PREFIX}-${from}(?=\\b|\\.)`, 'g'), formatId(to));
  for (const task of [plan, ...plan.phases]) {
    let raw = task.raw;
    raw = setField(raw, 'id', swap(task.data.id));
    raw = setField(raw, 'title', swap(task.data.title));
    if (task.kind === 'plan') raw = setField(raw, 'order', to);
    else raw = setField(raw, 'plan', formatId(to));
    if ((task.data.blocked_by ?? []).length)
      raw = setField(raw, 'blocked_by', task.data.blocked_by.map(swap));
    // Body links and the phase table name the old id too.
    const fence = raw.match(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/)[0];
    raw = fence + swap(raw.slice(fence.length));
    writeFileSync(task.path, raw);
  }
  const newDir = join(TASKS_DIR, planDirName(to, plan.stamp, plan.slug));
  renameSync(plan.dir, newDir);
  console.log(`${formatId(from)} → ${formatId(to)}  ${rel(newDir)}`);
  console.log(
    `\nnext: commit the rename, and update any commit you have not pushed yet that cites ${formatId(from)}`,
  );
}

// ── Entry ───────────────────────────────────────────────────────────────────

const COMMANDS = {
  new: [
    cmdNew,
    'new "<title>" [--slug s] [--priority P0-P3] [--specs MAT-61,…] [--owner name] [--dry]',
    `Create a plan: ${PREFIX.toLowerCase()}-NNN-YYMMDD-HHMM-slug/plan.md with the next free number.`,
  ],
  phase: [
    cmdPhase,
    `phase ${PREFIX}-12 "<title>" --area <area> [--model opus|sonnet|haiku] [--brainstorm yes|no] [--slug s] [--priority P1] [--blocked-by ${PREFIX}-12.1] [--specs …] [--dry]`,
    'Add a phase (one worker ticket) to a plan and list it in plan.md.',
  ],
  fix: [
    cmdFix,
    `fix ${PREFIX}-12.5 "<wrong behaviour>" --area <area> [--model haiku|sonnet|opus] [--test "…"] [--expected "…"] [--actual "…"] [--dry]`,
    'From a test phase: add a fix phase for a bug in implementation code, block the test phase on it.',
  ],
  list: [
    cmdList,
    `list [--status s1,s2] [--owner name] [--area api] [--plan ${PREFIX}-12] [--all] [--json]`,
    'The board in the terminal: open plans and their phases (--all includes closed ones).',
  ],
  show: [cmdShow, `show ${PREFIX}-12.1`, 'Print a task file with its status.'],
  path: [cmdPath, `path ${PREFIX}-12.1`, 'Print a task file path.'],
  start: [
    cmdStart,
    `start ${PREFIX}-12.1 [--owner name] [--note "…"]`,
    'Take a phase: in-progress, owner (git user.name), branch, started date, log line.',
  ],
  status: [
    cmdStatus,
    `status ${PREFIX}-12.1 <${STATUSES.join('|')}> [--note "why"]`,
    'Move a phase and log it.',
  ],
  done: [cmdDone, `done ${PREFIX}-12.1 [--note "…"]`, 'Close a phase: done, finished date, log line.'],
  set: [
    cmdSet,
    `set ${PREFIX}-12.1 key=value … (${Object.keys(SETTABLE).join(', ')})`,
    'Change frontmatter fields.',
  ],
  check: [
    cmdCheck,
    'check [--ids]',
    'Validate every task; --ids only looks for duplicate numbers (the sync script runs it).',
  ],
  renumber: [
    cmdRenumber,
    'renumber <plan folder> [--to N]',
    'Move a plan to a free number after a sync race (folder, ids, titles, links).',
  ],
};

function help() {
  console.log(
    `pnpm task <command>   (ids ${PREFIX}-12 / ${PREFIX}-12.1, files in ${rel(TASKS_DIR)}/, kanban at /tasks in the spec hub)\n`,
  );
  for (const [, usage, what] of Object.values(COMMANDS)) console.log(`  ${usage}\n      ${what}\n`);
  console.log(
    `statuses: ${STATUSES.join(', ')}\nareas:    ${AREAS.join(', ')}\nmodels:   ${MODELS.join(', ')} (default ${DEFAULT_MODEL})\npriority: ${PRIORITIES.join(', ')}`,
  );
}

try {
  const [command, ...rest] = process.argv.slice(2);
  const args = parseArgs(rest);
  if (!command || command === '--help' || command === 'help' || !COMMANDS[command]) {
    if (command && !COMMANDS[command] && command !== '--help' && command !== 'help')
      console.error(`unknown command "${command}"\n`);
    help();
    process.exit(command && !COMMANDS[command] && command !== '--help' && command !== 'help' ? 1 : 0);
  }
  if (args.flags.help) {
    const [, usage, what] = COMMANDS[command];
    console.log(`pnpm task ${usage}\n  ${what}`);
    process.exit(0);
  }
  COMMANDS[command][0](args);
} catch (error) {
  if (error instanceof TaskError) {
    console.error(`task: ${error.message}`);
    process.exit(1);
  }
  throw error;
}
