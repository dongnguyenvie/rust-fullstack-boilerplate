/**
 * API targets. Templates follow the modules the structure work settled on (`support`, `matches`,
 * `users`): module layout ENG-350..355, GraphQL naming ENG-58..66, queues ENG-102 / ENG-476,
 * events ENG-91 / ENG-474, ports ENG-473, Prisma ENG-120..129, layers ENG-471.
 */
import { readdirSync } from 'node:fs';
import {
  addConstructorParam,
  addImport,
  addToModuleArray,
  appendLine,
  insertInBlock,
  matching,
} from '../lib/edit.mjs';
import {
  CAMEL,
  GenError,
  KEBAB,
  assertName,
  camel,
  kebab,
  pascal,
  plural,
  sentence,
  singular,
  snake,
  upperSnake,
  words,
} from '../lib/names.mjs';

const API = 'apps/api';
const MODULES = `${API}/src/modules`;
const APP_MODULE = `${API}/src/app.module.ts`;
const LAYERS_FILE = `${API}/scripts/check-structure.ts`;
const REGISTRY = `${MODULES}/users/user-data.registry.ts`;
/** ENG-351 role suffixes a port name may end with; the implementation file takes the same one. */
const ROLE_SUFFIXES = new Set(['checker', 'matcher', 'guard', 'provider', 'service', 'strategy']);

const dirOf = (m) => `${MODULES}/${m}`;

function requireModule(plan, m) {
  assertName('module', m, KEBAB, 'support');
  if (!plan.exists(`${dirOf(m)}/${m}.module.ts`))
    throw new GenError(`module "${m}" not found (${dirOf(m)}/${m}.module.ts): pnpm gen api:module ${m}`);
}

/** Inserts `member` (a method, already indented by two) at the end of `export class <cls>`. */
function addClassMember(text, cls, member, present) {
  const m = text.match(new RegExp(`export class ${cls}\\b[^{]*\\{`));
  if (!m) throw new GenError(`class ${cls} not found`);
  const open = m.index + m[0].length - 1;
  const close = matching(text, open);
  if (present && present(text.slice(open, close))) return text;
  const body = text.slice(open + 1, close).replace(/\s+$/, '');
  return `${text.slice(0, open + 1)}${body}${body.trim() ? '\n\n' : '\n'}${member}\n${text.slice(close)}`;
}

/** The entity GraphQL class of a module (`BadgeModel` in `dtos/badge.dto.ts`), or null. */
function findEntity(plan, m, wanted) {
  const dir = `${dirOf(m)}/dtos`;
  const files = plan.exists(dir) ? readdirSync(plan.abs(dir)).filter((f) => f.endsWith('.dto.ts')) : [];
  const preferred = `${singular(m)}.dto.ts`;
  files.sort((a, b) => (a === preferred ? -1 : b === preferred ? 1 : 0));
  for (const f of files) {
    const text = plan.read(`${dir}/${f}`);
    for (const [, cls] of text.matchAll(/@ObjectType\([^)]*\)\s*export class (\w+)/g)) {
      if (!wanted || cls === wanted || cls === `${wanted}Model`)
        return { cls, file: f.replace(/\.ts$/, ''), prismaModel: cls.replace(/Model$/, '') };
    }
  }
  if (wanted) throw new GenError(`no @ObjectType class ${wanted} or ${wanted}Model in ${dir}/*.dto.ts`);
  return null;
}

const hasPrismaModel = (plan, m, model) => {
  const rel = `${API}/prisma/schema/${m}.prisma`;
  return plan.exists(rel) && new RegExp(`^model ${model} \\{`, 'm').test(plan.read(rel));
};

// ----------------------------------------------------------------- module

export function apiModule(plan, [m], flags) {
  assertName('module', m, KEBAB, 'badges');
  if (m.startsWith('@'))
    throw new GenError('infrastructure folders (@core, @shared, @queue) are not generated');
  const dir = dirOf(m);
  if (plan.exists(`${dir}/${m}.module.ts`)) throw new GenError(`${dir} already exists; nothing written`);
  const P = pascal(m);
  const model = flags['no-model'] ? null : (flags.model ?? pascal(singular(m)));
  if (model && !/^[A-Z][A-Za-z0-9]*$/.test(model))
    throw new GenError('--model is a PascalCase singular (Badge)');
  const svc = camel(m);
  const entity = model ? { cls: `${model}Model`, file: `${kebab(model)}.dto` } : null;

  plan.create(
    `${dir}/${m}.module.ts`,
    `import { Module } from '@nestjs/common';
import { ${P}Resolver } from './${m}.resolver';
import { ${P}Service } from './${m}.service';

/** ${sentence(m)} (TODO: spec reference). Layer: see LAYERS in scripts/check-structure.ts (ENG-471). */
@Module({
  providers: [${P}Service, ${P}Resolver],
  exports: [${P}Service],
})
export class ${P}Module {}
`,
  );
  plan.create(
    `${dir}/${m}.service.ts`,
    `import { Injectable } from '@nestjs/common';
import { PrismaService } from '@core/prisma/prisma.service';

/** ${sentence(m)}: the module's business logic; resolvers stay thin and call it. */
@Injectable()
export class ${P}Service {
  constructor(private readonly prisma: PrismaService) {}
}
`,
  );
  plan.create(
    `${dir}/${m}.resolver.ts`,
    `import { Resolver } from '@nestjs/graphql';
import { ${P}Service } from './${m}.service';

/** Member operations of ${m}; staff operations go in \`${m}-admin.resolver.ts\` (ENG-355). */
@Resolver()
export class ${P}Resolver {
  constructor(private readonly ${svc}: ${P}Service) {}
}
`,
  );
  const barrel = [
    `export { ${P}Module } from './${m}.module';`,
    `export { ${P}Service } from './${m}.service';`,
  ];
  if (entity) {
    plan.create(
      `${dir}/dtos/${entity.file}.ts`,
      `import { Field, ID, ObjectType } from '@nestjs/graphql';

/** A ${words(model).join(' ')} as clients see it (TODO: spec reference). */
@ObjectType('${model}')
export class ${entity.cls} {
  @Field(() => ID) id: string;
  @Field(() => Date) createdAt: Date;
}
`,
    );
    barrel.push(`export { ${entity.cls} } from './dtos/${entity.file}';`);
    const table = snake(plural(kebab(model)));
    plan.create(
      `${API}/prisma/schema/${m}.prisma`,
      `// ${sentence(m)} (TODO: spec reference). One file per module, no relation to another module's
// models: refer to a member or another module's row by a bare @db.Uuid column (ENG-121, ENG-129).
model ${model} {
  id        String   @id @default(uuid(7)) @db.Uuid
  createdAt DateTime @default(now()) @map("created_at") @db.Timestamptz(6)
  updatedAt DateTime @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(6)

  @@map("${table}")
}
`,
    );
    plan.edit(REGISTRY, (text) =>
      insertInBlock(
        text,
        /USER_DATA_REGISTRY: Record<string, UserDataFate> = \{/,
        `// ${m}\n  ${model}: none,`,
        (block) => new RegExp(`^\\s+${model}:`, 'm').test(block),
      ).replace(`\n  // ${m}\n`, `\n\n  // ${m}\n`),
    );
    plan.next(
      `pnpm --filter api db:migrate -- --name add-${m}   (ENG-400; commit the migration folder with the schema)`,
    );
    plan.next('pnpm --filter api prisma:generate');
    plan.next(
      `${model} is \`none\` in users/user-data.registry.ts: once it holds member ids make it { purge: '<file>' } or { keep: '<why>' } (ENG-129)`,
    );
  } else {
    plan.create(`${dir}/dtos/.gitkeep`, '');
  }
  plan.create(`${dir}/index.ts`, `${barrel.join('\n')}\n`);

  plan.edit(APP_MODULE, (text) => {
    const withImport = addImport(text, `@modules/${m}/${m}.module`, `${P}Module`, { after: /^@modules\// });
    return addToModuleArray(withImport, 'imports', `${P}Module`);
  });

  // ENG-471: the module gets a layer slot; by default a new layer just below `admin`.
  const join = flags.layer;
  const before = flags.before ?? 'admin';
  plan.edit(LAYERS_FILE, (text) => {
    const start = text.indexOf('const LAYERS: string[][] = [');
    if (start < 0) throw new GenError(`LAYERS not found in ${LAYERS_FILE}`);
    const end = matching(text, text.indexOf('[', text.indexOf('=', start)));
    const block = text.slice(start, end);
    if (block.includes(`'${m}'`)) return text;
    const lines = block.split('\n');
    const target = join ?? before;
    const i = lines.findIndex((l) => l.includes(`'${target}'`));
    if (i < 0)
      throw new GenError(`module '${target}' is not in LAYERS (--layer / --before take an existing module)`);
    if (join) lines[i] = lines[i].replace(/\]/, `, '${m}']`);
    else lines.splice(i, 0, `${lines[i].match(/^\s*/)[0]}['${m}'],`);
    return text.slice(0, start) + lines.join('\n') + text.slice(end);
  });
  plan.next(`add '${m}' to the layer order of ENG-471 in engineering.md (the same slot as in LAYERS)`);
  plan.next(`pnpm gen api:operation ${m} <fooBar> [--mutation] [--admin] [--paged]`);
}

// ---------------------------------------------------------------- service

/**
 * The service a generated method goes to: the module's main `<Module>Service`, or with
 * `--service <use-case>` the use-case service `services/<use-case>.service.ts` (ENG-481), created
 * and registered when missing. `from(dir)` is its import path from a file in `dir` of the module.
 */
function serviceTarget(plan, m, useCase) {
  if (!useCase) {
    return {
      rel: `${dirOf(m)}/${m}.service.ts`,
      cls: `${pascal(m)}Service`,
      field: camel(m),
      from: (sub) => `${sub ? '..' : '.'}/${m}.service`,
    };
  }
  assertName('--service', useCase, KEBAB, 'badge-awards');
  if (useCase === m) throw new GenError(`--service ${m} is the main service: leave --service out`);
  const target = {
    rel: `${dirOf(m)}/services/${useCase}.service.ts`,
    cls: `${pascal(useCase)}Service`,
    field: camel(useCase),
    from: (sub) => `${sub ? '..' : '.'}/services/${useCase}.service`,
  };
  if (!plan.exists(target.rel)) createUseCaseService(plan, m, useCase, target);
  return target;
}

function createUseCaseService(plan, m, useCase, { rel, cls }) {
  plan.create(
    rel,
    `import { Injectable } from '@nestjs/common';
import { PrismaService } from '@core/prisma/prisma.service';

/**
 * ${sentence(useCase)} (TODO: spec reference): one use case of ${m} (ENG-481). Resolvers, processors and
 * listeners inject it directly; it may inject a lower reader of the module, never a service that injects it.
 */
@Injectable()
export class ${cls} {
  constructor(private readonly prisma: PrismaService) {}
}
`,
  );
  plan.edit(`${dirOf(m)}/${m}.module.ts`, (text) =>
    addToModuleArray(addImport(text, `./services/${useCase}.service`, cls), 'providers', cls),
  );
}

/** `api:service <module> <use-case>`: a use-case service (ENG-481), exported with `--export`. */
export function apiService(plan, [m, useCase], flags) {
  requireModule(plan, m);
  assertName('use case', useCase, KEBAB, 'badge-awards');
  const rel = `${dirOf(m)}/services/${useCase}.service.ts`;
  if (plan.exists(rel)) throw new GenError(`${rel} already exists; nothing written`);
  const { cls } = serviceTarget(plan, m, useCase);
  if (flags.export) {
    plan.edit(`${dirOf(m)}/${m}.module.ts`, (text) => addToModuleArray(text, 'exports', cls));
    plan.edit(`${dirOf(m)}/index.ts`, (text) =>
      appendLine(text, `export { ${cls} } from './services/${useCase}.service';`),
    );
  }
  plan.next(
    `put methods in it with --service ${useCase}: pnpm gen api:operation ${m} <fooBar> --service ${useCase} / api:job ${m} <job> --service ${useCase}`,
  );
  plan.next('shared pure helpers of the split services go in utils/<name>.util.ts (ENG-481)');
}

// -------------------------------------------------------------- operation

const resolverClassOf = (m, stem) =>
  stem === m
    ? `${pascal(m)}Resolver`
    : stem === `${m}-admin`
      ? `Admin${pascal(m)}Resolver`
      : `${pascal(stem)}Resolver`;

export function apiOperation(plan, [m, op], flags) {
  requireModule(plan, m);
  assertName('operation', op, CAMEL, 'fooBar');
  const admin = Boolean(flags.admin) || /^admin[A-Z]/.test(op);
  if (flags.admin && !/^admin[A-Z]/.test(op))
    throw new GenError(`staff-only operations start with admin (ENG-62): use admin${pascal(op)}`);
  if (flags.mutation && (flags.query || flags.paged))
    throw new GenError('--mutation cannot be combined with --query or --paged');
  const kind = flags.mutation ? 'Mutation' : 'Query';
  const paged = Boolean(flags.paged);
  const P = pascal(m);
  const Op = pascal(op);
  const file = kebab(op);
  const dir = dirOf(m);
  const target = serviceTarget(plan, m, flags.service);
  const svcClass = target.cls;
  const entity = findEntity(plan, m, flags.entity);
  if (paged && !entity)
    throw new GenError(
      `a paged operation lists an entity: add dtos/${singular(m)}.dto.ts or pass --entity <Class>`,
    );
  const servicePath = target.rel;
  const serviceText = plan.read(servicePath);
  const prisma =
    entity &&
    hasPrismaModel(plan, m, entity.prismaModel) &&
    /private readonly prisma: PrismaService/.test(serviceText)
      ? camel(entity.prismaModel)
      : null;
  const field = entity ? camel(entity.prismaModel) : null;
  // Output shape (ENG-60, ENG-61): a page, the entity under its own name, or `{ ok }`.
  const shape = paged ? 'page' : kind === 'Query' && entity ? 'entity' : 'ok';

  // DTOs (ENG-58, ENG-352).
  plan.createNew(
    `${dir}/dtos/${file}.input.ts`,
    paged
      ? `import { InputType } from '@nestjs/graphql';
import { CursorPaginationInput } from '@shared/dtos/cursor-pagination.input';

/** \`first\` / \`after\` plus the filters of ${op} (ENG-61: paging never sits in a nested filter). */
@InputType()
export class ${Op}Input extends CursorPaginationInput {}
`
      : `import { Field, ID, InputType } from '@nestjs/graphql';
import { IsUUID } from 'class-validator';

@InputType()
export class ${Op}Input {
  @Field(() => ID) @IsUUID() id: string;
}
`,
  );
  const output = {
    page: `import { Field, ObjectType } from '@nestjs/graphql';
import { PageInfo } from '@shared/dtos/cursor-output.factory';
import { ${entity?.cls} } from './${entity?.file}';

@ObjectType()
export class ${Op}Output {
  @Field(() => [${entity?.cls}]) data: ${entity?.cls}[];
  @Field(() => PageInfo) pageInfo: PageInfo;
}
`,
    entity: `import { Field, ObjectType } from '@nestjs/graphql';
import { ${entity?.cls} } from './${entity?.file}';

@ObjectType()
export class ${Op}Output {
  @Field(() => ${entity?.cls}, { nullable: true }) ${field}: ${entity?.cls} | null;
}
`,
    ok: `import { Field, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class ${Op}Output {
  @Field(() => Boolean) ok: boolean;
}
`,
  }[shape];
  plan.createNew(`${dir}/dtos/${file}.output.ts`, output);

  // Resolver (ENG-355): the module's main one, or `<m>-admin.resolver.ts` for staff.
  const stem = flags.resolver ?? (admin ? `${m}-admin` : m);
  const resolverRel = `${dir}/${stem}.resolver.ts`;
  const cls = resolverClassOf(m, stem);
  if (!plan.exists(resolverRel)) {
    plan.create(
      resolverRel,
      `import { Resolver } from '@nestjs/graphql';

/** ${admin ? `Staff operations of ${m} in the admin console (ENG-62, ENG-356)` : `Operations of ${m}`}. */
@Resolver()
export class ${cls} {}
`,
    );
    plan.edit(`${dir}/${m}.module.ts`, (text) =>
      addToModuleArray(addImport(text, `./${stem}.resolver`, cls), 'providers', cls),
    );
  }
  const permission = flags.permission ?? 'ADMIN_WRITE';
  const actor = admin ? 'actorId' : 'userId';
  const guard = admin
    ? `  @PoliciesGuard({ permissions: [PermissionKey.${permission}] })`
    : '  @MemberGuard()';
  const principal = admin ? 'StaffPrincipal' : 'MemberPrincipal';
  plan.edit(resolverRel, (text) => {
    let t = addImport(text, '@nestjs/graphql', ['Args', kind, 'Resolver']);
    t = addImport(t, '@core/decorators/current-user.decorator', 'CurrentUser');
    t = addImport(t, '@core/auth/principals', `type ${principal}`);
    if (admin) {
      t = addImport(t, '@repo/core', 'PermissionKey');
      t = addImport(t, '@core/guards/policies.guard', 'PoliciesGuard');
    } else t = addImport(t, '@core/guards/member-auth.guard', 'MemberGuard');
    t = addImport(t, `./dtos/${file}.input`, `${Op}Input`);
    t = addImport(t, `./dtos/${file}.output`, `${Op}Output`);
    // Resolvers inject the service that owns the use case directly (ENG-481).
    if (!new RegExp(`private readonly \\w+: ${svcClass}\\b`).test(t)) {
      t = addImport(t, target.from(false), svcClass);
      t = addConstructorParam(
        t,
        cls,
        target.field === op ? `${target.field}Service` : target.field,
        svcClass,
      );
    }
    const svcField = t.match(new RegExp(`private readonly (\\w+): ${svcClass}\\b`))[1];
    if (svcField === op)
      throw new GenError(
        `${resolverRel}: the field ${svcField} has the operation's name; rename the field first`,
      );
    const method = `  /** TODO: what ${op} does (spec reference). */
${guard}
  @${kind}(() => ${Op}Output)
  ${op}(@CurrentUser() user: ${principal}, @Args('input') input: ${Op}Input): Promise<${Op}Output> {
    return this.${svcField}.${op}(user.id, input);
  }`;
    return addClassMember(t, cls, method, (body) => new RegExp(`\\b${op}\\(`).test(body));
  });

  // Service method.
  const dtos = flags.service ? '../dtos' : './dtos';
  plan.edit(servicePath, (text) => {
    let t = addImport(text, `${dtos}/${file}.input`, `type ${Op}Input`);
    t = addImport(t, `${dtos}/${file}.output`, `type ${Op}Output`);
    let body;
    if (shape === 'page' && prisma) {
      t = addImport(t, '@shared/pagination/cursor', 'decodeCursor');
      t = addImport(t, '@shared/pagination/paginate', 'paginate');
      body = `    const first = input.first ?? 20;
    const after = input.after
      ? decodeCursor<{ id: string }>(input.after, (v): v is { id: string } => typeof v.id === 'string')
      : null;
    // UUID v7 ids are time-ordered, so \`id\` is the keyset (ENG-61). Fetch one extra row for hasNextPage.
    const rows = await this.prisma.${prisma}.findMany({
      where: after ? { id: { gt: after.id } } : {},
      orderBy: { id: 'asc' },
      take: first + 1,
    });
    return paginate(rows, { first, after: input.after, cursorOf: (row) => ({ id: row.id }) });`;
    } else if (shape === 'page') {
      t = addImport(t, '@shared/pagination/paginate', 'paginate');
      body = `    const first = input.first ?? 20;
    // TODO: fetch \`first + 1\` rows after the cursor (decodeCursor from @shared/pagination/cursor).
    const rows: ${entity.cls}[] = [];
    return paginate(rows, { first, after: input.after, cursorOf: (row) => ({ id: row.id }) });`;
      t = addImport(t, `${dtos}/${entity.file}`, `type ${entity.cls}`);
    } else if (shape === 'entity' && prisma) {
      body = `    const ${field} = await this.prisma.${prisma}.findUnique({ where: { id: input.id } });
    return { ${field} };`;
    } else if (shape === 'entity') {
      body = `    // TODO: load it; a refusal throws the module's DomainError subclass (ENG-51, ENG-53).
    return { ${field}: null };`;
    } else {
      body = `    // TODO: do it; a refusal throws the module's DomainError subclass (ENG-51, ENG-53).
    return { ok: true };`;
    }
    const method = `  /** TODO: what ${op} does (spec reference). */
  async ${op}(${actor}: string, input: ${Op}Input): Promise<${Op}Output> {
${body}
  }`;
    return addClassMember(t, svcClass, method, (b) => new RegExp(`\\b${op}\\(`).test(b));
  });

  if (admin && !flags.permission)
    plan.warn(`${op} is guarded by PermissionKey.ADMIN_WRITE: pass --permission <KEY> for the real one`);
  plan.next('pnpm check:dto   (regenerates apps/api/schema.gql and checks the names)');
  plan.next(`pnpm gen web:graphql <feature> ${op}  /  pnpm gen mobile:graphql <feature> ${op}`);
}

// -------------------------------------------------------------------- job

export function apiJob(plan, [m, name], flags) {
  requireModule(plan, m);
  assertName('job name', name, KEBAB, 'send-digest');
  const queue = flags.queue ?? m;
  assertName('--queue', queue, KEBAB, m);
  const Q = upperSnake(queue);
  const P = pascal(queue);
  const dir = dirOf(m);
  const jobsRel = `${dir}/jobs/${queue}.jobs.ts`;
  const procRel = `${dir}/jobs/${queue}.processor.ts`;
  const key = camel(name);
  const value = `${queue}.${name}`;
  const Payload = `${pascal(name)}Job`;
  const Union = `${P}Job`;
  const target = serviceTarget(plan, m, flags.service);
  const svcClass = target.cls;
  const svc = target.field;
  const payload = `/** Payload of a \`${value}\` job (TODO: spec reference). */
export interface ${Payload} {
  id: string;
}`;

  if (!plan.exists(jobsRel)) {
    plan.create(
      jobsRel,
      `/** ENG-102, ENG-476: the \`${queue}\` queue (TODO: what it runs), its jobs and payloads; worker \`./${queue}.processor.ts\`. */
export const ${Q}_QUEUE = '${queue}';

export const ${Q}_JOBS = {
  ${key}: '${value}',
} as const;

${payload}

export type ${Union} = ${Payload};
`,
    );
    plan.create(
      procRel,
      `import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { ${Q}_JOBS, ${Q}_QUEUE, type ${Payload}, type ${Union} } from './${queue}.jobs';
import { ${svcClass} } from '${target.from(true)}';

/** Worker for the \`${queue}\` queue (ENG-102). Retries come from the queue defaults; handlers are idempotent. */
@Processor(${Q}_QUEUE)
export class ${P}Processor extends WorkerHost {
  private readonly logger = new Logger(${P}Processor.name);

  constructor(private readonly ${svc}: ${svcClass}) {
    super();
  }

  async process(job: Job<${Union}>): Promise<unknown> {
    if (job.name === ${Q}_JOBS.${key}) return this.${svc}.${key}(job.data as ${Payload});

    this.logger.warn(\`Unknown ${queue} job \${job.name}\`);
    return null;
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job | undefined, error: Error): void {
    const label = job ? \`\${job.name} (\${job.id})\` : 'before it could be read';
    this.logger.error(\`${sentence(queue)} job \${label} failed: \${error?.message ?? error}\`, error?.stack);
  }

  /** An unhandled \`error\` on the worker would be fatal; a Redis blip must not take the API down. */
  @OnWorkerEvent('error')
  onError(error: Error): void {
    this.logger.error(\`${sentence(queue)} worker error: \${error?.message ?? error}\`);
  }
}
`,
    );
    plan.edit(`${dir}/${m}.module.ts`, (text) => {
      let t = addImport(text, '@queue/core', 'registerQueue');
      t = addImport(t, `./jobs/${queue}.jobs`, `${Q}_QUEUE`);
      t = addImport(t, `./jobs/${queue}.processor`, `${P}Processor`);
      t = addToModuleArray(t, 'imports', `registerQueue(${Q}_QUEUE)`, `${Q}_QUEUE`);
      return addToModuleArray(t, 'providers', `${P}Processor`);
    });
  } else {
    plan.edit(jobsRel, (text) => {
      if (new RegExp(`^\\s+${key}:`, 'm').test(text)) throw new GenError(`${Q}_JOBS already has ${key}`);
      if (new RegExp(`\\b(interface|type) ${Payload}\\b`).test(text))
        throw new GenError(`${jobsRel} already declares ${Payload}: pick another job name`);
      let t = insertInBlock(text, new RegExp(`export const ${Q}_JOBS = \\{`), `${key}: '${value}',`);
      const union = t.match(new RegExp(`export type ${Union} =([^;]*);`));
      if (!union) throw new GenError(`no \`export type ${Union} = …;\` union in ${jobsRel}`);
      t = t.replace(
        union[0],
        `${payload}\n\nexport type ${Union} =${union[1].replace(/\s+$/, '')} | ${Payload};`,
      );
      return t;
    });
    plan.edit(procRel, (text) => {
      const unknown = text.indexOf('this.logger.warn(`Unknown');
      const cls = text.match(/export class (\w+Processor)\b/)?.[1];
      if (unknown < 0 || !cls) {
        plan.warn(
          `${procRel}: dispatch ${Q}_JOBS.${key} to ${svcClass}.${key}(job.data as ${Payload}) yourself`,
        );
        return text;
      }
      // Processors inject the service that owns the job directly (ENG-481).
      let t = text;
      if (!new RegExp(`private readonly \\w+: ${svcClass}\\b`).test(t)) {
        t = addImport(t, target.from(true), svcClass);
        t = addConstructorParam(t, cls, svc, svcClass);
      }
      const svcField = t.match(new RegExp(`private readonly (\\w+): ${svcClass}\\b`))[1];
      const at = t.indexOf('this.logger.warn(`Unknown');
      let lineStart = t.lastIndexOf('\n', at) + 1;
      // Before the blank line that separates the dispatch from the unknown-job warning.
      const prev = t.lastIndexOf('\n', lineStart - 2) + 1;
      if (!t.slice(prev, lineStart).trim()) lineStart = prev;
      const line = `    if (job.name === ${Q}_JOBS.${key}) return this.${svcField}.${key}(job.data as ${Payload});\n`;
      t = t.slice(0, lineStart) + line + t.slice(lineStart);
      t = addImport(t, `./${queue}.jobs`, `type ${Payload}`);
      return t;
    });
  }

  plan.edit(target.rel, (text) => {
    const t = addImport(text, `${flags.service ? '..' : '.'}/jobs/${queue}.jobs`, `type ${Payload}`);
    const method = `  /** Runs a \`${value}\` job (TODO: spec reference). Idempotent: BullMQ retries a failed attempt. */
  async ${key}(job: ${Payload}): Promise<void> {
    // TODO: do the work for job.id.
  }`;
    return addClassMember(t, svcClass, method, (b) => new RegExp(`\\b${key}\\(`).test(b));
  });

  plan.next(
    `produce it: constructor(@InjectQueue(${Q}_QUEUE) private readonly queue: Queue<${Union}>) … ` +
      `this.queue.add(${Q}_JOBS.${key}, { id }, { jobId: jobId(${Q}_JOBS.${key}, id) })   (jobId from @queue/core, ENG-102)`,
  );
  plan.next('a schedule is a job scheduler on this queue at module init (ENG-103), not a new queue');
}

// ------------------------------------------------------------------ event

export function apiEvent(plan, [m, name], flags) {
  requireModule(plan, m);
  assertName('event name', name, CAMEL, 'badgeAwarded');
  const dir = dirOf(m);
  const rel = `${dir}/${m}.events.ts`;
  const value = `${m}.${name}`;
  const Event = /[A-Z]/.test(name) ? `${pascal(name)}Event` : `${pascal(singular(m))}${pascal(name)}Event`;
  const payload = `/** Payload of \`${value}\` (TODO: spec reference). Emitted after the commit. */
export interface ${Event} {
  id: string;
}`;
  let group = `${upperSnake(singular(m))}_EVENTS`;
  if (!plan.exists(rel)) {
    plan.create(
      rel,
      `/** Domain events of ${m} (ENG-91): \`<module>.<pastTense>\`, emitted with these constants, never a raw string. */
export const ${group} = {
  ${name}: '${value}',
} as const;

${payload}
`,
    );
  } else {
    const text = plan.read(rel);
    const groups = [...text.matchAll(/export const (\w+_EVENTS) = \{/g)].map((x) => x[1]);
    group = flags.group ?? (groups.includes(group) ? group : (groups[0] ?? group));
    plan.edit(rel, (t) => {
      if (new RegExp(`'${value.replace('.', '\\.')}'`).test(t))
        throw new GenError(`${rel} already declares ${value}`);
      const withKey = groups.includes(group)
        ? insertInBlock(t, new RegExp(`export const ${group} = \\{`), `${name}: '${value}',`)
        : `${t.replace(/\s*$/, '')}\n\nexport const ${group} = {\n  ${name}: '${value}',\n} as const;\n`;
      return `${withKey.replace(/\s*$/, '')}\n\n${payload}\n`;
    });
  }
  plan.edit(`${dir}/index.ts`, (text) => appendLine(text, `export * from './${m}.events';`));

  // A listener (ENG-474, ENG-479): in this module or a higher one, `<listener>-<topic>.listener.ts`.
  if (flags.listen) {
    const lm = flags.listen;
    requireModule(plan, lm);
    const own = lm === m;
    const stem = own ? `${m}-events` : `${lm}-${m}`;
    const lrel = `${dirOf(lm)}/${stem}.listener.ts`;
    const cls = `${pascal(stem)}Listener`;
    const from = own ? `./${m}.events` : `@modules/${m}`;
    const handler = `on${pascal(name)}`;
    if (!plan.exists(lrel)) {
      plan.create(
        lrel,
        `import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';

/** Reactions of ${lm} to ${own ? 'its own' : `${m}'s`} domain events (ENG-474). Listeners never throw into the emitter. */
@Injectable()
export class ${cls} {}
`,
      );
      plan.edit(`${dirOf(lm)}/${lm}.module.ts`, (text) =>
        addToModuleArray(addImport(text, `./${stem}.listener`, cls), 'providers', cls),
      );
    }
    plan.edit(lrel, (text) => {
      let t = addImport(text, '@nestjs/event-emitter', 'OnEvent');
      t = addImport(t, from, [group, `type ${Event}`]);
      const method = `  @OnEvent(${group}.${name})
  ${handler}(event: ${Event}): void {
    // TODO: react to event.id.
  }`;
      return addClassMember(t, cls, method, (b) => b.includes(`${group}.${name})`));
    });
    if (!own)
      plan.next(
        `${lm} must sit above ${m} in LAYERS (ENG-471, checked by pnpm --filter api check:structure)`,
      );
  }
  plan.next(
    `emit after the commit: this.events.emit(${group}.${name}, { id } satisfies ${Event})   (EventEmitter2 from @nestjs/event-emitter)`,
  );
}

// ------------------------------------------------------------------- port

export function apiPort(plan, [name], flags) {
  assertName('port name', name, KEBAB, 'badge-checker');
  const parts = words(name);
  const area = flags.area ?? parts[0];
  assertName('--area', area, KEBAB, 'auth');
  const Iface = pascal(name);
  const TOKEN = upperSnake(name);
  const portRel = `${MODULES}/@core/${area}/${name}.port.ts`;
  const bind = flags.bind;
  const suffix = ROLE_SUFFIXES.has(parts.at(-1)) ? parts.at(-1) : 'service';
  const rest = ROLE_SUFFIXES.has(parts.at(-1)) ? parts.slice(0, -1).join('-') : name;
  const implStem = bind ? `${bind}-${rest}` : null;
  const Impl = bind
    ? `${pascal(bind)}${Iface}${suffix === 'service' && !Iface.endsWith('Service') ? 'Service' : ''}`
    : null;

  plan.createNew(
    portRel,
    `/**
 * Port (ENG-473): TODO who asks what.${bind ? ` The ${bind} module's \`${Impl}\` implements it and binds the token.` : ''}
 */
export interface ${Iface} {
  /** TODO: replace with the real question. */
  check(userId: string): Promise<boolean>;
}

export const ${TOKEN} = Symbol('${TOKEN}');
`,
  );
  if (bind) {
    requireModule(plan, bind);
    const implRel = `${dirOf(bind)}/services/${implStem}.${suffix}.ts`;
    plan.createNew(
      implRel,
      `import { Injectable } from '@nestjs/common';
import type { ${Iface} } from '@core/${area}/${name}.port';

/** ${bind}'s side of \`${TOKEN}\` (ENG-473): bound in \`${bind}.module.ts\`. */
@Injectable()
export class ${Impl} implements ${Iface} {
  async check(userId: string): Promise<boolean> {
    // TODO: answer for userId.
    return false;
  }
}
`,
    );
    plan.edit(`${dirOf(bind)}/${bind}.module.ts`, (text) => {
      let t = addImport(text, `@core/${area}/${name}.port`, TOKEN);
      t = addImport(t, `./services/${implStem}.${suffix}`, Impl);
      t = addToModuleArray(t, 'providers', Impl);
      t = addToModuleArray(
        t,
        'providers',
        `{ provide: ${TOKEN}, useExisting: ${Impl} }`,
        `provide: ${TOKEN}`,
      );
      t = addToModuleArray(t, 'exports', TOKEN);
      if (!/@Global\(\)/.test(t)) {
        t = addImport(t, '@nestjs/common', 'Global');
        t = t.replace('@Module(', '@Global()\n@Module(');
      }
      return t;
    });
  }
  plan.next(`inject it: constructor(@Inject(${TOKEN}) private readonly ${camel(name)}: ${Iface})`);
  plan.next(`list ${TOKEN} under "Ports today" in ENG-473 (engineering.md)`);
  if (!bind)
    plan.next(
      'bind it in the higher module: { provide: TOKEN, useExisting: Impl }, export the token, @Global() (or rerun with --bind <module>)',
    );
}
