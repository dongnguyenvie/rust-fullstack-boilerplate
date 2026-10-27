#!/usr/bin/env node
/**
 * One generator toolkit for api, web, mobile and core (engineering.md *Generators*, ENG-510..517).
 *
 *   pnpm gen <target> <args…> [flags]     pnpm gen --help     pnpm gen <target> --help
 *
 * Plain Node ESM, no dependencies of its own (GraphQL documents read apps/api's `graphql`).
 * Every target writes files that already pass the structure gates; `pnpm gen:check` proves it.
 */
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Plan } from './lib/plan.mjs';
import { GenError } from './lib/names.mjs';
import { apiEvent, apiJob, apiModule, apiOperation, apiPort, apiService } from './targets/api.mjs';
import { coreEnum } from './targets/core.mjs';
import { mobileFeature, mobileGraphql, mobileHook, mobileScreen } from './targets/mobile.mjs';
import { webAdminPage, webComposable, webFeature, webGraphql, webPage } from './targets/web.mjs';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

/** Flags that take no value. */
const BOOLEAN = new Set([
  'dry',
  'dry-run',
  'help',
  'mutation',
  'query',
  'admin',
  'paged',
  'no-input',
  'no-model',
  'export',
  'no-format',
  'get',
]);

export const TARGETS = {
  'api:module': {
    run: apiModule,
    usage: 'api:module <name> [--model <Model> | --no-model] [--layer <module> | --before <module>]',
    example: 'pnpm gen api:module badges',
    what: [
      'A domain module (ENG-350): <name>.module.ts, .service.ts, .resolver.ts, dtos/, index.ts barrel (ENG-475),',
      'registered in FEATURE_MODULES (src/feature-modules.ts: the API and the worker boot it) and given a',
      'MODULE_LAYER in <name>.module.ts (ENG-471, read by check-structure.ts): a new layer',
      'below `admin` by default, --layer <m> joins the layer of <m>, --before <m> adds a layer below <m>.',
      'With a model (default: the singular of <name>, --model to name it, --no-model to skip):',
      'prisma/schema/<name>.prisma (ENG-120..129), dtos/<model>.dto.ts (`<Model>Model`, ENG-59) and a',
      '`none` entry in users/user-data.registry.ts. Then: db:migrate (ENG-400) and prisma:generate.',
      'Always: <name>.errors.ts (STATUS record + <Singular>Error extends DomainError, ENG-51..53) and its',
      'code group <Singular>ErrorCode = errorCodes(E.NOT_FOUND) in @repo/core error-code.constant.ts (ENG-52).',
    ],
  },
  'api:operation': {
    run: apiOperation,
    usage:
      'api:operation <module> <fooBar> [--mutation | --query] [--admin] [--paged] [--no-input] [--service <use-case>] [--entity <Class>] [--permission <KEY>] [--resolver <stem>]',
    example: 'pnpm gen api:operation badges adminBadges --admin --paged --permission SUPPORT_READ',
    what: [
      'A root operation (ENG-58..66): dtos/<foo-bar>.input.ts + .output.ts, the resolver method and the service',
      'method. Query by default. Output: a page { data, pageInfo } with --paged (paginate(), cursors from',
      '@shared/pagination, ENG-61), { <entity> } for a query when the module has an entity DTO, else { ok }.',
      'Member operations get @MemberGuard() in <module>.resolver.ts; --admin (name must start with `admin`,',
      'ENG-62) gets @PoliciesGuard in <module>-admin.resolver.ts (created and registered when missing, ENG-355).',
      'The service method goes to <Module>Service, or with --service <use-case> to services/<use-case>.service.ts',
      '(created when missing, ENG-481); the resolver injects that service directly.',
      '--no-input (ENG-58, ENG-555) makes a query that takes no argument: no input file or @InputType (an empty one',
      'breaks the schema build), the resolver and service methods take no `input`; not with --paged.',
    ],
  },
  'api:service': {
    run: apiService,
    usage: 'api:service <module> <use-case> [--export]',
    example: 'pnpm gen api:service badges badge-awards',
    what: [
      'A use-case service (ENG-481): services/<use-case>.service.ts (`<UseCase>Service`), provided by the module;',
      '--export also exports it from the module and the barrel for other modules. Split a service past ~300 lines',
      'this way; resolvers, job handlers and listeners inject the use-case service, shared pure helpers go in',
      'utils/<name>.util.ts. Fill it with api:operation / api:job --service <use-case>.',
    ],
  },
  'api:job': {
    run: apiJob,
    usage:
      'api:job <lane> <job> --service <service-file-stem> [--module <domain-module>] [--cron "<pattern>"]',
    example: 'pnpm gen api:job matches remind --service match-expiry',
    what: [
      'A BullMQ job on a lane of the central @jobs module (ENG-482..485). The lane (kebab; key camelCase) is',
      'created when QUEUES lacks it: its <Lane>Producer (producers/, in PRODUCERS) and <Lane>Processor',
      '(processors/<lane>/, extends LaneProcessor, routes by dispatch(), provided by ProcessorsModule).',
      'The job: QUEUES.<lane>.jobs.<jobCamel> = "<lane>.<job>", a <Job>Job payload in payloads.ts joined to the',
      'lane union, <Lane>Producer.enqueue<Job>(id) through addUnique() and jobId(), a <Job>Handler in',
      '<lane>.handlers.ts and its processor entry. The handler calls <Service>.<jobCamel>() of the module',
      '--module names (default: the lane), services/<stem>.service.ts or the main service: created when missing,',
      'given a TODO method, exported by the module and its barrel; the module is imported by ProcessorsModule.',
      '--cron "<pattern>" (UTC) adds a SCHEDULES entry { queue, schedulerId: "<lane>-<job>", job, pattern }',
      'instead of a payload and a producer method (ENG-486).',
    ],
  },
  'api:event': {
    run: apiEvent,
    usage: 'api:event <module> <pastTenseCamel> [--listen <module>] [--group <X_EVENTS>]',
    example: 'pnpm gen api:event badges awarded --listen badges',
    what: [
      'A domain event (ENG-91): <X>_EVENTS.<name> = "<module>.<name>" and its payload interface in',
      '<module>.events.ts, re-exported by the barrel. --listen <m> adds an @OnEvent handler in',
      '<m>/<m>-<module>.listener.ts (or <module>-events.listener.ts in the same module, ENG-474, ENG-479).',
    ],
  },
  'api:port': {
    run: apiPort,
    usage: 'api:port <name> [--area <core-area>] [--bind <module>]',
    example: 'pnpm gen api:port badge-checker --area badges --bind badges',
    what: [
      'A port (ENG-473): interface + Symbol token in @core/<area>/<name>.port.ts (area defaults to the first',
      'word). --bind <m> writes the implementation in <m>/services/<m>-<name>.<role>.ts and binds it in',
      '<m>.module.ts ({ provide, useExisting }, exported, @Global()).',
    ],
  },
  'web:page': {
    run: webPage,
    usage: 'web:page <route> [--layout <name>] [--feature <x>] [--title "English title"]',
    example: 'pnpm gen web:page app/settings/badges --layout app --feature settings',
    what: [
      'app/pages/<route>.vue (route only, ENG-460) and app/views/<route>/view.vue, the title key in EN + VI,',
      'the ROUTES entry (page() / pageWith(), ENG-385) and `false` under i18n.pages for app, admin, sign-in and',
      'onboarding routes. Alias: pnpm gen:page.',
    ],
  },
  'web:feature': {
    run: webFeature,
    usage: 'web:feature <name>',
    example: 'pnpm gen web:feature promo-banner',
    what: [
      'app/features/<name>/: index.ts barrel, <name>-types.ts, components/ composables/. Alias: pnpm gen:feature.',
    ],
  },
  'web:admin-page': {
    run: webAdminPage,
    usage: 'web:admin-page <area> [--permission <KEY>] [--icon <LucideName>] [--title "English title"]',
    example: 'pnpm gen web:admin-page badges --permission SUPPORT_READ --icon Award',
    what: [
      'A console area (ENG-384): features/admin-<area>, the page /admin/<area> on the admin layout, title',
      'admin.<area>.title, nav label nav.admin.<key> and an ADMIN_NAV entry guarded by --permission.',
    ],
  },
  'web:graphql': {
    run: webGraphql,
    usage: 'web:graphql <operation> [--module <api-module>]',
    example: 'pnpm gen web:graphql submitSupportRequest',
    what: [
      'A document for an existing API operation, built from apps/api/schema.gql, appended to',
      'app/graphql/<api-module>/{queries,mutations,subscriptions}.graphql; the module is the one whose',
      'resolver declares the field (ENG-131). Then: pnpm --filter web codegen.',
    ],
  },
  'web:composable': {
    run: webComposable,
    usage: 'web:composable <feature> <use-name> [--operation <OperationName>] [--get] [--export]',
    example: 'pnpm gen web:composable matches use-match --operation Match',
    what: [
      'app/features/<feature>/composables/use-<name>.ts (ENG-381, ENG-383). With --operation it imports',
      '<Name>Document from ~/graphql (a document web:graphql wrote) and runs it: villus in a member feature',
      '(no cachePolicy; a query fills state with refresh(), a page uses fetchOnMount: false with refresh() and',
      'loadMore(), --get makes a query a one-shot get(); a mutation returns its failure, ENG-433), adminRequest',
      'in a console area features/admin-* (ENG-384). Without it, a minimal composable. --export adds it to the',
      'barrel (only what other folders use, ENG-458).',
    ],
  },
  'mobile:feature': {
    run: mobileFeature,
    usage: 'mobile:feature <name> [--title "English title"]',
    example: 'pnpm gen mobile:feature badges',
    what: [
      'src/features/<name>/: index.ts barrel and i18n/en.ts + vi.ts merged in src/i18n (ENG-493, ENG-494);',
      'screens/, components/ and hooks/ appear when a file is written into them (ENG-376).',
    ],
  },
  'mobile:screen': {
    run: mobileScreen,
    usage: 'mobile:screen <route> [--feature <f>] [--name <screen>] [--title "English title"]',
    example: 'pnpm gen mobile:screen badges/[badgeId] --feature badges',
    what: [
      'A thin route app/<route>.tsx (ENG-490, params as props ENG-491) and the screen',
      'src/features/<f>/screens/<name>-screen.tsx (ENG-492) exported from the barrel, its title in the feature messages,',
      'and a routes entry in src/core/navigation/routes.ts (ENG-108). The feature defaults to the first route segment.',
    ],
  },
  'mobile:graphql': {
    run: mobileGraphql,
    usage: 'mobile:graphql <operation> [--module <api-module>]',
    example: 'pnpm gen mobile:graphql submitSupportRequest',
    what: [
      'A document for an existing API operation, built from apps/api/schema.gql, appended to',
      'src/graphql/<api-module>/{queries,mutations,subscriptions}.graphql; the module is the one whose',
      'resolver declares the field (ENG-496). Then: pnpm --filter mobile codegen.',
    ],
  },
  'mobile:hook': {
    run: mobileHook,
    usage: 'mobile:hook <feature> <use-name> [--operation <OperationName>] [--export]',
    example: 'pnpm gen mobile:hook matches use-match-detail --operation Match',
    what: [
      'src/features/<feature>/hooks/use-<name>.ts (ENG-376, ENG-392). With --operation it imports',
      '<Name>Document from @/graphql (a document mobile:graphql wrote) in the one urql style (ENG-370, ENG-371):',
      'a query is useQuery with a requestPolicy returning its value, loading, error, reload; a page is',
      'client.query with refresh / loadMore and their errors; a mutation is client.mutation in usePending',
      'returning a Result and pending (ENG-372); a subscription goes through useSubscriptionEvent. Without it,',
      'a minimal hook. --export lists it in the barrel, only for a hook other features use (ENG-393).',
    ],
  },
  'core:enum': {
    run: coreEnum,
    usage: 'core:enum <Name> [--values A,B,C] [--area <file>] [--description "…"]',
    example: 'pnpm gen core:enum BadgeKind --values GOLD,SILVER --area badge',
    what: [
      'A value set clients need (ENG-104, ENG-127): packages/core/src/enums/<area>.enum.ts (+ enums/index.ts),',
      'The API registers it for GraphQL (ENG-546) and both codegens map it to the core enum (ENG-547) by themselves.',
    ],
  },
};

export function parseArgs(argv) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith('--')) positional.push(arg);
    else if (arg.includes('=')) flags[arg.slice(2, arg.indexOf('='))] = arg.slice(arg.indexOf('=') + 1);
    else if (BOOLEAN.has(arg.slice(2))) flags[arg.slice(2)] = true;
    else {
      const value = argv[++i];
      if (value === undefined || value.startsWith('--')) throw new GenError(`${arg} needs a value`);
      flags[arg.slice(2)] = value;
    }
  }
  return { positional, flags };
}

function help(target) {
  if (target) {
    const t = TARGETS[target];
    console.log(`pnpm gen ${t.usage}\n\n  ${t.what.join('\n  ')}\n\n  e.g. ${t.example}`);
    return;
  }
  console.log(`pnpm gen <target> <args…> [flags]   — new building blocks that already pass the structure gates (ENG-510)

Common flags: --dry (print the plan, write nothing), --no-format (skip Prettier on the touched files),
--help (this text, or one target's). Existing files are never overwritten; registries, barrels and
config are edited idempotently, so a rerun adds nothing twice.

Targets:`);
  const width = Math.max(...Object.keys(TARGETS).map((k) => k.length));
  for (const [name, t] of Object.entries(TARGETS)) {
    console.log(`\n  ${name.padEnd(width)}  ${t.usage.slice(name.length + 1)}`);
    for (const line of t.what) console.log(`  ${' '.repeat(width)}  ${line}`);
    console.log(`  ${' '.repeat(width)}  e.g. ${t.example}`);
  }
  console.log(`
Aliases: pnpm gen:page = gen web:page, pnpm gen:feature = gen web:feature.
Self-check: pnpm gen:check generates one sample of every target in a throwaway worktree, runs the
gates and removes it (minutes; run it after changing a template or a structure rule, not in typecheck:all).
Each target prints its follow-up steps (migration, codegen, spec lines) under "next:".`);
}

export function run(argv, { root = REPO_ROOT } = {}) {
  const [target, ...rest] = argv;
  const { positional, flags } = parseArgs(rest);
  if (!target || target === '--help' || target === '-h' || target === 'help') return help();
  if (!TARGETS[target]) throw new GenError(`unknown target "${target}". pnpm gen --help lists them.`);
  if (flags.help) return help(target);
  const plan = new Plan(flags.root ? resolve(flags.root) : root, {
    dry: Boolean(flags.dry || flags['dry-run']),
    format: !flags['no-format'],
  });
  TARGETS[target].run(plan, positional, flags);
  return plan.commit();
}

if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  try {
    run(process.argv.slice(2));
  } catch (error) {
    if (!(error instanceof GenError)) throw error;
    console.error(`gen: ${error.message}`);
    process.exit(1);
  }
}
