/**
 * Term list for `pnpm check:strip` (scripts/check-strip.mjs, ENG-561): what a fork of this repo
 * must not keep once the old product is stripped (docs/new-project.md §6).
 *
 * ┌──────────────────────────────────────────────────────────────────────────────────────────┐
 * │ FORK: EDIT THIS FILE. It describes the product being stripped (here: Heart Flint, a      │
 * │ swipe-to-match dating app). In this repo the check fails by design: it lists the product. │
 * │ - Drop a term or a prefix when the fork keeps that module (docs/new-project.md §2).       │
 * │ - A hit you reviewed and keep goes in ALLOW with a reason, never a deleted term.          │
 * └──────────────────────────────────────────────────────────────────────────────────────────┘
 *
 * A group:
 *   name      shown in the report and selected with `--group <name>`
 *   paths     git pathspecs to scan (tracked files); default: the whole repo
 *   exclude   globs skipped for this group, on top of EXCLUDE
 *   words     true: every pattern is matched as a word or a camelCase / snake_case part, ignoring
 *             case (`swipe` hits `SwipeCard`, `getSwipes`, `SWIPE_LIMIT`, not `Swiper`);
 *             false: the pattern is a plain JS regex source, case-sensitive unless it says `(?i:…)`
 *   advisory  true: hits are listed for review but do not fail the check
 *   patterns  JS regex sources; file paths are matched as well as file contents
 */

/** Never scanned: this list, the guide that names every term, lockfile, generated code. */
export const EXCLUDE = [
  'scripts/strip-terms.mjs',
  'docs/new-project.md',
  'pnpm-lock.yaml',
  '**/__generated__/**',
  'apps/api/openapi.yaml',
  'apps/api/component/mailer/templates/gen/**',
  // The strip plan itself is named after the old product.
  'apps/specs/specs/tasks/**',
];

/** Reviewed hits that stay: { path: '<glob>', line: '<regex source, optional>', why: '<reason>' }. */
export const ALLOW = [
  {
    path: 'apps/api/migrations/20261031120000_baseline.sql',
    why: 'an applied migration is never edited (ENG-400); BP-1.13 writes the new baseline',
  },
  // The product line says what the repo is being stripped from (BP-1.1); BP-1.22 rewrites SUMMARY.md.
  { path: 'CLAUDE.md', line: 'Heart Flint', why: 'product line: being stripped from Heart Flint (BP-1)' },
  { path: 'SUMMARY.md', line: 'Heart Flint', why: 'product paragraph until the SUMMARY rewrite (BP-1.22)' },
  {
    path: 'packages/repo-skills/IMPROVEMENTS.md',
    why: 'retrospective of past plans: it names the product those plans built (history, not code)',
  },
  // The `underage` report reason and ban reason stay in the kept safety and moderation rules.
  ...[
    'apps/api/module/safety/**',
    'apps/api/module/moderation/**',
    'apps/api/internal/enum/safety.go',
    'packages/core/src/enums/safety.enum.ts',
  ].map((path) => ({
    path,
    line: 'underage|Underage|UNDERAGE',
    why: 'report reason and ban reason `underage` (SAF-16, SAF-35, MOD-18, MOD-22, MOD-80)',
  })),
  // The ban reason `underage` comes from the API (SAF/MOD rules kept), so the client shows it too.
  {
    path: 'apps/mobile/src/features/auth/**',
    line: 'underage',
    why: 'ban reason `underage` from the API (MOD-18, MOD-22), shown on the banned screen',
  },
  {
    path: 'apps/mobile/src/features/safety/**',
    line: 'underage|UNDERAGE',
    why: 'report reason `underage` from the API (SAF-16), listed in the report sheet',
  },
  {
    path: 'apps/mobile/src/features/subscriptions/purchase-sync.tsx',
    line: 'isConsumable',
    why: 'expo-iap `finishTransaction` option name (subscriptions are not consumed), not a product term',
  },
];

export const GROUPS = [
  {
    name: 'names',
    // docs/new-project.md §6 grep 1: the old product name and its task ids / storage prefix.
    words: false,
    patterns: ['(?i:heart[ _-]?flint)', '(?i:heartflint)', '(?<![A-Za-z0-9])(?i:hf)(?:-[0-9]|[.:])'],
  },
  {
    name: 'prefixes',
    // docs/new-project.md §6 grep 2: rule prefixes of removed spec files still cited in code.
    // Keep only the prefixes of the modules the fork removes: profile (PRO, which also holds the
    // photo rules, re-cited by BP-1.3), discovery (DIS), matching (MAT). CHA, SAF, MOD, SUB stay.
    paths: ['apps', 'packages', 'scripts'],
    exclude: ['apps/specs/specs/**'],
    words: false,
    patterns: ['(?<![A-Za-z])(?:PRO|DIS|MAT)-[0-9]+'],
  },
  {
    name: 'terms',
    // docs/new-project.md §6 grep 3, the specific part, plus the leftovers forks found late.
    words: true,
    patterns: [
      // dating core
      'swip(?:e|es|ed|ing)',
      'unmatch(?:ed|es|ing)?',
      'super[ _-]?likes?',
      'likes[ _-]?you',
      'likes[ _-]?blur',
      'top[ _-]?picks?',
      'icebreakers?',
      'interested[ _-]?in',
      'underage',
      'dating',
      'tinder',
      'new[ _-]?match(?:es)?(?:[ _-]?preview)?',
      'mutual[ _-]?likes?',
      'match[ _-]?(?:expiry|created|model|list)',
      "it'?s[ _-]?a[ _-]?match",
      'profile[ _-]?(?:cards?|prompts?)',
      'clearable[ _-]?fields?',
      // demo members (ENG-404)
      'is[ _-]?demo',
      'seed[ _:-]?demo',
      'demo[ _-]?members?',
      // chats extras, moderation screening: out of the kept slim modules (calls, voice, screening)
      'live[ _-]?kit',
      'face[ _-]?verify',
      'voice[ _-]?messages?',
      'spam[ _-]?classifier',
      // subscriptions extras: drop the line when the fork keeps them
      'promo[ _-]?codes?',
      'invite[ _-]?codes?',
      'referrals?',
      'balance[ _-]?ledger',
      'consumables?',
      // safety
      'contact[ _-]?blocks?',
      // the old baseline migration (docs/new-project.md §3.7)
      '20261020122406_baseline',
    ],
  },
  {
    name: 'review',
    // docs/new-project.md §6 grep 3, the generic part: words other products also use. Listed, not
    // failed; a fork that is done reviews every hit and moves the ones that stay to ALLOW.
    paths: ['apps', 'packages', 'scripts', 'docs'],
    words: true,
    advisory: true,
    patterns: [
      'matches',
      'discover(?:y)?',
      'decks?',
      'boosts?',
      'passports?',
      'genders?',
      'birthdays?',
      'selfies?',
      'likes',
    ],
  },
];
