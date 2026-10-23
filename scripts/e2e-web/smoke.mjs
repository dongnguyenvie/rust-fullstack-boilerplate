#!/usr/bin/env node
/**
 * `pnpm e2e:web`: browser smoke of the web app against a running local stack (README.md here).
 *
 * 1. Visits the public pages signed out.
 * 2. Signs a fresh member in by email OTP, reading the code from Mailpit (so the OTP mail is
 *    really rendered and delivered), then sets the member ACTIVE in SQL to skip onboarding.
 * 3. Signs the seeded admin in with password + TOTP, re-enrolling the authenticator each run
 *    (the enrolment secret is read off the page, the code made with the API's otplib).
 * 4. Visits every page in apps/web/app/pages as the right kind of user.
 *
 * A page fails on: a page error, `Failed to resolve component`, a 5xx response, a GraphQL error
 * (a placeholder id on a `[param]` page may answer NOT_FOUND), or a member / admin page that
 * lands back on a sign-in page. Exit code 1 when anything failed.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const API_DIR = join(REPO_ROOT, 'apps/api');
const PAGES_DIR = join(REPO_ROOT, 'apps/web/app/pages');

/** apps/api/.env, under the process env (the same precedence the API uses). */
function apiEnv() {
  const env = {};
  try {
    for (const line of readFileSync(join(API_DIR, '.env'), 'utf8').split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m) env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
    }
  } catch {
    // No .env: everything comes from the process env.
  }
  return { ...env, ...process.env };
}

const env = apiEnv();
const WEB_URL = (process.env.E2E_WEB_URL ?? 'http://127.0.0.1:3000').replace(/\/$/, '');
const MAILPIT_URL = (process.env.E2E_MAILPIT_URL ?? 'http://127.0.0.1:8025').replace(/\/$/, '');
const HEADED = process.argv.includes('--headed');
const NAV_TIMEOUT_MS = 60_000;
/** A placeholder for `[id]` / `[code]` / `[theme]` segments. */
const PLACEHOLDER_ID = '00000000-0000-7000-8000-000000000000';
/** What a placeholder id may legitimately answer on a `[param]` page (code or message, e.g. CAMPAIGN_NOT_FOUND). */
const PARAM_ERROR_CODES = /NOT_FOUND/;

// The API's own copies, so the TOTP math is the one the server verifies with.
const apiRequire = createRequire(join(API_DIR, 'package.json'));
const pg = apiRequire('pg');
const { createGuardrails, generateSync } = await import(pathToFileURL(apiRequire.resolve('otplib')).href);

function requireEnv(name) {
  if (!env[name]) throw new Error(`${name} is not set (process env or apps/api/.env).`);
  return env[name];
}

/** Dev databases only: this script rewrites member and admin rows. */
function localDb() {
  const url = requireEnv('DATABASE_URL');
  const host = new URL(url).hostname;
  if (!['localhost', '127.0.0.1', '::1'].includes(host)) {
    throw new Error(`DATABASE_URL points at ${host}; the smoke only runs against a local database.`);
  }
  return new pg.Client({ connectionString: url });
}

async function sql(text, values = []) {
  const client = localDb();
  await client.connect();
  try {
    return await client.query(text, values);
  } finally {
    await client.end();
  }
}

// ---------------------------------------------------------------- routes

function pageFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? pageFiles(full) : name.endsWith('.vue') ? [full] : [];
  });
}

/** `admin/users/[id].vue` → `/admin/users/<placeholder>`; `index.vue` is its folder. */
function routes() {
  return pageFiles(PAGES_DIR)
    .map((file) => {
      const segments = relative(PAGES_DIR, file)
        .replace(/\.vue$/, '')
        .split(sep);
      if (segments.at(-1) === 'index') segments.pop();
      const param = segments.some((s) => /^\[.*\]$/.test(s));
      const path = '/' + segments.map((s) => (/^\[.*\]$/.test(s) ? PLACEHOLDER_ID : s)).join('/');
      const area = segments[0] === 'app' ? 'member' : segments[0] === 'admin' ? 'admin' : 'public';
      return { path, param, area, file: relative(REPO_ROOT, file) };
    })
    .sort((a, b) => a.path.localeCompare(b.path));
}

// ---------------------------------------------------------------- page checks

/** Collects what a page does wrong while it loads; `take()` returns and resets it. */
function watch(page) {
  let problems = [];
  let notes = [];
  page.on('pageerror', (error) => problems.push(`page error: ${error.message}`));
  page.on('console', (msg) => {
    const text = msg.text();
    if (/Failed to resolve component/.test(text)) problems.push(`console: ${text.split('\n')[0]}`);
    // "Failed to load resource" repeats a response that is noted below with its URL.
    else if (msg.type() === 'error' && !text.startsWith('Failed to load resource')) {
      notes.push(`console error: ${text.split('\n')[0].slice(0, 200)}`);
    }
  });
  page.on('response', async (response) => {
    const url = response.url();
    const status = response.status();
    if (status >= 500) problems.push(`${status} ${response.request().method()} ${url}`);
    // A 401 from the member session refresh is the signed-out (or admin-only) probe, not a problem.
    else if (status >= 400 && !(status === 401 && url.endsWith('/api/session/refresh'))) {
      notes.push(`${status} ${response.request().method()} ${url}`);
    }
    if (!/\/graphql(\?|$)/.test(url) || response.request().method() !== 'POST') return;
    try {
      const body = await response.json();
      for (const error of body?.errors ?? []) {
        const code = error.extensions?.code ?? error.extensions?.errorCode ?? '';
        const request = response.request().postDataJSON() ?? {};
        const op =
          request.operationName ?? request.query?.match(/^\s*(?:query|mutation)\s+(\w+)/m)?.[1] ?? '?';
        problems.push({ graphql: true, code, text: `GraphQL ${op}: ${code} ${error.message}` });
      }
    } catch {
      // Not JSON (a websocket upgrade or an aborted request): nothing to check.
    }
  });
  return {
    take() {
      const out = { problems, notes };
      problems = [];
      notes = [];
      return out;
    },
  };
}

async function settle(page) {
  await page.waitForLoadState('networkidle', { timeout: 10_000 }).catch(() => {});
  await page.waitForTimeout(300);
}

async function visit(page, watcher, route) {
  watcher.take();
  let status = 0;
  try {
    const response = await page.goto(WEB_URL + route.path, { waitUntil: 'load', timeout: NAV_TIMEOUT_MS });
    status = response?.status() ?? 0;
    await settle(page);
  } catch (error) {
    return {
      route,
      status,
      landed: page.url(),
      failures: [`navigation: ${error.message.split('\n')[0]}`],
      notes: [],
    };
  }
  const { problems, notes } = watcher.take();
  const failures = [];
  for (const problem of problems) {
    if (typeof problem === 'string') failures.push(problem);
    else if (route.param && PARAM_ERROR_CODES.test(problem.text))
      notes.push(`${problem.text} (placeholder id)`);
    else failures.push(problem.text);
  }
  if (status >= 500) failures.push(`document ${status}`);
  if (status === 404 && !route.param) failures.push('document 404');
  const landed = new URL(page.url()).pathname;
  if (route.area === 'member' && landed.startsWith('/sign-in')) failures.push(`redirected to ${landed}`);
  if (route.area === 'admin' && route.path !== '/admin/sign-in' && landed === '/admin/sign-in') {
    failures.push(`redirected to ${landed}`);
  }
  return { route, status, landed, failures, notes };
}

// ---------------------------------------------------------------- sign-in

async function mailpitCode(to, since) {
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    const res = await fetch(`${MAILPIT_URL}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`);
    if (!res.ok) throw new Error(`Mailpit search answered ${res.status} (is Mailpit on ${MAILPIT_URL}?)`);
    const { messages = [] } = await res.json();
    const fresh = messages.find((m) => new Date(m.Created).getTime() >= since);
    if (fresh) {
      const message = await (await fetch(`${MAILPIT_URL}/api/v1/message/${fresh.ID}`)).json();
      const code =
        (message.Text ?? '').match(/\b(\d{6})\b/)?.[1] ?? (message.HTML ?? '').match(/>\s*(\d{6})\s*</)?.[1];
      if (!code) throw new Error(`OTP mail "${message.Subject}" arrived without a 6-digit code.`);
      return { code, subject: message.Subject, from: message.From?.Address };
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`No OTP mail for ${to} in Mailpit after 30 s (SMTP_HOST / SMTP_PORT must point at it).`);
}

async function signInMember(page, email) {
  await page.goto(`${WEB_URL}/sign-in`, { waitUntil: 'load', timeout: NAV_TIMEOUT_MS });
  await settle(page);
  const since = Date.now() - 1000;
  await page.fill('#sign-in-email', email);
  await page.click('form button[type="submit"]');
  const mail = await mailpitCode(email, since);
  const firstSlot = page.locator('input[autocomplete="one-time-code"]').first();
  await firstSlot.waitFor({ timeout: 15_000 });
  await firstSlot.click();
  await page.keyboard.type(mail.code, { delay: 30 });
  await page.waitForURL(
    (url) => !url.pathname.startsWith('/sign-in') || url.pathname === '/sign-in/consent',
    {
      timeout: 30_000,
    },
  );
  await settle(page);
  // A new account accepts the current ToS / Privacy first (ACC-27).
  if (new URL(page.url()).pathname === '/sign-in/consent') {
    for (const box of await page.locator('button[role="checkbox"], input[type="checkbox"]').all())
      await box.click();
    await page.click('button[type="submit"], main button:not([type="button"])');
    await page.waitForURL((url) => !url.pathname.startsWith('/sign-in'), { timeout: 30_000 });
    await settle(page);
  }
  return { mail, landed: new URL(page.url()).pathname };
}

async function signInAdmin(page, email, password) {
  // Re-enrol each run: the secret is only ever shown on the enrolment step.
  const { rows } = await sql(
    `UPDATE admin_accounts SET totp_secret_enc = NULL, totp_pending_enc = NULL, totp_enabled_at = NULL,
       must_change_password = false, failed_attempts = 0, locked_until = NULL
     WHERE email = $1 RETURNING id`,
    [email],
  );
  if (!rows.length)
    throw new Error(`No admin ${email}: run \`pnpm --filter api seed\` with ADMIN_EMAIL set.`);
  await sql('DELETE FROM admin_recovery_codes WHERE admin_id = $1', [rows[0].id]);

  await page.goto(`${WEB_URL}/admin/sign-in`, { waitUntil: 'load', timeout: NAV_TIMEOUT_MS });
  await settle(page);
  await page.fill('#admin-email', email);
  await page.fill('#admin-password', password);
  await page.click('form button[type="submit"]');
  const secretText = page.locator('p.font-mono');
  await secretText.waitFor({ timeout: 15_000 });
  const secret = (await secretText.innerText()).replace(/\s+/g, '');
  const code = generateSync({ secret, guardrails: createGuardrails({ MIN_SECRET_BYTES: 10 }) });
  await page.fill('#admin-code', code);
  await page.click('form button[type="submit"]');
  // First enrolment shows the recovery codes once: tick "saved", then continue.
  const saved = page.locator('button[role="checkbox"], input[type="checkbox"]').first();
  await saved.waitFor({ timeout: 15_000 });
  await saved.click();
  await page.locator('label:has(button[role="checkbox"]) + button').click();
  await page.waitForURL((url) => url.pathname.startsWith('/admin') && url.pathname !== '/admin/sign-in', {
    timeout: 30_000,
  });
  await settle(page);
  return { landed: new URL(page.url()).pathname };
}

// ---------------------------------------------------------------- run

function report(label, results) {
  console.log(`\n${label}`);
  for (const r of results) {
    const mark = r.failures.length ? '✗' : '✓';
    const where =
      r.landed && new URL(r.landed, WEB_URL).pathname !== r.route.path
        ? ` → ${new URL(r.landed, WEB_URL).pathname}`
        : '';
    console.log(`  ${mark} ${r.route.path} [${r.status}]${where}`);
    for (const f of r.failures) console.log(`      ✗ ${f}`);
    for (const n of r.notes) console.log(`      · ${n}`);
  }
}

async function main() {
  const all = routes();
  const adminEmail = requireEnv('ADMIN_EMAIL').trim().toLowerCase();
  const adminPassword = requireEnv('ADMIN_PASSWORD');
  const browser = await chromium.launch({ headless: !HEADED });
  const results = [];
  const steps = [];
  try {
    // Signed out: public pages (sign-in and onboarding included; they redirect as designed).
    const anon = await browser.newPage();
    const anonWatch = watch(anon);
    const publicResults = [];
    for (const route of all.filter((r) => r.area === 'public'))
      publicResults.push(await visit(anon, anonWatch, route));
    report('Public pages (signed out)', publicResults);
    results.push(...publicResults);

    // Member: email OTP, then ACTIVE in SQL.
    const member = await (await browser.newContext()).newPage();
    const memberWatch = watch(member);
    const email = `smoke-member+${Date.now()}@heartflint.dev`;
    const signedIn = await signInMember(member, email);
    steps.push(
      `member OTP mail delivered: "${signedIn.mail.subject}" from ${signedIn.mail.from} to ${email}`,
    );
    steps.push(`member signed in, landed on ${signedIn.landed}`);
    // What onboarding would have set: the status, the basics the deck needs and a location (Ho Chi Minh City).
    const activated = await sql(
      `UPDATE users SET status = 'ACTIVE', first_name = 'Smoke', birthday = '1995-06-15', gender = 'WOMAN',
         interested_in = ARRAY['MAN'], lat = 10.7769, lng = 106.7009, location_updated_at = now(),
         time_zone = 'Asia/Ho_Chi_Minh' WHERE email = $1`,
      [email],
    );
    if (activated.rowCount !== 1)
      throw new Error(`Could not set ${email} ACTIVE (${activated.rowCount} rows).`);
    steps.push('member set ACTIVE (with a location) in SQL');
    memberWatch.take();
    const memberResults = [];
    for (const route of all.filter((r) => r.area === 'member'))
      memberResults.push(await visit(member, memberWatch, route));
    report(`Member pages (${email})`, memberResults);
    results.push(...memberResults);

    // Admin: password + TOTP.
    const admin = await (await browser.newContext()).newPage();
    const adminWatch = watch(admin);
    const adminIn = await signInAdmin(admin, adminEmail, adminPassword);
    steps.push(`admin ${adminEmail} signed in with TOTP, landed on ${adminIn.landed}`);
    adminWatch.take();
    const adminResults = [];
    for (const route of all.filter((r) => r.area === 'admin'))
      adminResults.push(await visit(admin, adminWatch, route));
    report(`Admin pages (${adminEmail})`, adminResults);
    results.push(...adminResults);
  } finally {
    await browser.close();
  }

  const failed = results.filter((r) => r.failures.length);
  console.log('\nSign-in');
  for (const s of steps) console.log(`  ✓ ${s}`);
  console.log(`\n${results.length} pages visited, ${failed.length} failed.`);
  if (failed.length) process.exitCode = 1;
}

main().catch((error) => {
  console.error(`\ne2e:web aborted: ${error.message}`);
  process.exitCode = 1;
});
