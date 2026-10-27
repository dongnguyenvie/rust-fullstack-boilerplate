/**
 * API targets. Templates follow the modules the structure work settled on (`support`, `matches`,
 * `users`): module layout ENG-350..355, GraphQL naming ENG-58..66, jobs on the `@jobs` lanes
 * ENG-102 / ENG-476 / ENG-482..487, events ENG-91 / ENG-474, ports ENG-473, Prisma ENG-120..129,
 * layers ENG-471.
 */
import { readdirSync } from 'node:fs';
import {
  addConstructorParam,
  addImport,
  addToModuleArray,
  appendLine,
  hasWord,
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
const FEATURE_MODULES_FILE = `${API}/src/feature-modules.ts`;
/** Each module declares its layer here (ENG-471); `check-structure.ts` reads it. */
const LAYER_DECLARATION = /^export const MODULE_LAYER\s*=\s*(\d+)\s*;?\s*$/m;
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

// ----------------------------------------------------------------- errors

const ERROR_CODES_FILE = 'packages/core/src/constants/error-code.constant.ts';
/** Status of a generic code (ENG-54, ENG-55); any other code starts as 400 and the author checks it. */
const CODE_STATUS = {
  NOT_FOUND: 'NOT_FOUND',
  RATE_LIMITED: 'TOO_MANY_REQUESTS',
  TOO_MANY_ATTEMPTS: 'TOO_MANY_REQUESTS',
  PERMISSION_REQUIRED: 'FORBIDDEN',
  ENTITLEMENT_REQUIRED: 'FORBIDDEN',
  OPERATION_IN_PROGRESS: 'CONFLICT',
  RESOURCE_VERSION_CONFLICT: 'CONFLICT',
};

/** `SampleError` of `samples.errors.ts`, or null when the module has no errors file. */
function errorClassOf(plan, m) {
  const rel = `${dirOf(m)}/${m}.errors.ts`;
  return plan.exists(rel)
    ? (plan.read(rel).match(/export class (\w+) extends DomainError\b/)?.[1] ?? null)
    : null;
}

/**
 * The module's refusals (ENG-51..53): the code group `<Name>ErrorCode` in `@repo/core`
 * (`errorCodes(E.NOT_FOUND)` to start, ENG-52) and `<m>.errors.ts` with its full `STATUS` record and
 * `<Name>Error extends DomainError`. `<Name>` is the module's singular (`matches` → `MatchError`),
 * as in the existing modules. A group that already exists is reused with its codes.
 */
function addModuleErrors(plan, m) {
  const name = pascal(singular(m));
  const group = `${name}ErrorCode`;
  let codes = ['NOT_FOUND'];
  plan.edit(ERROR_CODES_FILE, (text) => {
    const existing = text.match(new RegExp(`export const ${group} = errorCodes\\(([^)]*)\\)`));
    if (existing) {
      codes = [...existing[1].matchAll(/E\.([A-Z][A-Z0-9_]*)/g)].map((c) => c[1]);
      plan.warn(`${group} already exists in ${ERROR_CODES_FILE}: ${m}.errors.ts maps its codes`);
      return text;
    }
    return appendLine(
      text,
      `\nexport const ${group} = errorCodes(E.NOT_FOUND);\nexport type ${group} = (typeof ${group})[keyof typeof ${group}];`,
    );
  });
  const guessed = codes.filter((c) => !CODE_STATUS[c]);
  if (guessed.length)
    plan.warn(`${m}.errors.ts maps ${guessed.join(', ')} to BAD_REQUEST: check each status`);
  const status = codes
    .map((c) => `  [${group}.${c}]: HttpStatus.${CODE_STATUS[c] ?? 'BAD_REQUEST'},`)
    .join('\n');
  plan.create(
    `${dirOf(m)}/${m}.errors.ts`,
    `import { HttpStatus } from '@nestjs/common';
import { ${group} } from '@repo/core';
import { DomainError } from '@core/errors/domain-error';

/**
 * Refusals of ${m} (TODO: spec reference; ENG-51..53). A new code goes to ${group} in @repo/core
 * (ENG-52) and gets its status here; throw sites use \`new ${name}Error(${group}.X)\`, never a literal.
 */
const STATUS: Record<${group}, HttpStatus> = {
${status}
};

export class ${name}Error extends DomainError<${group}> {
  constructor(code: ${group}, extra?: Record<string, unknown>) {
    super(code, STATUS[code], extra);
  }
}
`,
  );
  plan.next(`pnpm --filter @repo/core build   (${group} in ${ERROR_CODES_FILE})`);
}

// ----------------------------------------------------------------- module

/** `{ module: layer number }` of every domain module, read from the `MODULE_LAYER` of its module file. */
function layersOf(plan) {
  const out = {};
  for (const d of readdirSync(plan.abs(MODULES), { withFileTypes: true })) {
    if (!d.isDirectory() || d.name.startsWith('@')) continue;
    const rel = `${MODULES}/${d.name}/${d.name}.module.ts`;
    const n = plan.exists(rel) && LAYER_DECLARATION.exec(plan.read(rel));
    if (n) out[d.name] = Number(n[1]);
  }
  return out;
}

/**
 * The layer number of a new module (ENG-471): `--layer <m>` joins the layer of <m>; otherwise a new layer
 * just below `--before <m>` (default `admin`): the highest number under it plus 10, or the middle when
 * that leaves no room.
 */
function newLayer(plan, flags) {
  const layers = layersOf(plan);
  const known = (name) => {
    if (layers[name] === undefined)
      throw new GenError(`module '${name}' has no MODULE_LAYER (--layer / --before take an existing module)`);
    return layers[name];
  };
  if (flags.layer) return known(flags.layer);
  const top = known(flags.before ?? 'admin');
  const below = Math.max(0, ...Object.values(layers).filter((n) => n < top));
  const slot = below + 10 < top ? below + 10 : Math.floor((below + top) / 2);
  if (slot <= below)
    throw new GenError(`no free layer number below ${top}: renumber MODULE_LAYER in the modules first`);
  return slot;
}

export function apiModule(plan, [m], flags) {
  assertName('module', m, KEBAB, 'badges');
  if (m.startsWith('@'))
    throw new GenError('infrastructure folders (@core, @shared, @jobs) are not generated');
  const dir = dirOf(m);
  if (plan.exists(`${dir}/${m}.module.ts`)) throw new GenError(`${dir} already exists; nothing written`);
  const P = pascal(m);
  const model = flags['no-model'] ? null : (flags.model ?? pascal(singular(m)));
  if (model && !/^[A-Z][A-Za-z0-9]*$/.test(model))
    throw new GenError('--model is a PascalCase singular (Badge)');
  const svc = camel(m);
  const entity = model ? { cls: `${model}Model`, file: `${kebab(model)}.dto` } : null;
  const layer = newLayer(plan, flags);

  plan.create(
    `${dir}/${m}.module.ts`,
    `import { Module } from '@nestjs/common';
import { ${P}Resolver } from './${m}.resolver';
import { ${P}Service } from './${m}.service';

/** Layer in the import order: this module imports only lower numbers (ENG-471). */
export const MODULE_LAYER = ${layer};

/** ${sentence(m)} (TODO: spec reference). */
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
  addModuleErrors(plan, m);

  // ENG-512: the composition roots boot FEATURE_MODULES (the API and the worker), not AppModule.
  plan.edit(FEATURE_MODULES_FILE, (text) =>
    insertInBlock(
      addImport(text, `@modules/${m}/${m}.module`, `${P}Module`, { after: /^import .* from '@modules\// }),
      /export const FEATURE_MODULES = \[/,
      `${P}Module,`,
      (block) => hasWord(block, `${P}Module`),
    ),
  );
  plan.next(
    `${m} has layer ${layer} (MODULE_LAYER in ${m}.module.ts, ENG-471): adjust it if it imports a module of a higher number`,
  );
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
 * ${sentence(useCase)} (TODO: spec reference): one use case of ${m} (ENG-481). Resolvers, job handlers and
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
    `put methods in it with --service ${useCase}: pnpm gen api:operation ${m} <fooBar> --service ${useCase} / api:job <lane> <job> --service ${useCase} --module ${m}`,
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
  // ENG-58: an operation takes no argument or `input: FooBarInput!`; an empty `@InputType()` breaks the schema build.
  const noInput = Boolean(flags['no-input']);
  if (noInput && paged)
    throw new GenError('--no-input cannot be combined with --paged (a page takes first / after)');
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
  if (!noInput)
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
    let t = addImport(text, '@nestjs/graphql', [...(noInput ? [] : ['Args']), kind, 'Resolver']);
    t = addImport(t, '@core/decorators/current-user.decorator', 'CurrentUser');
    t = addImport(t, '@core/auth/principals', `type ${principal}`);
    if (admin) {
      t = addImport(t, '@repo/core', 'PermissionKey');
      t = addImport(t, '@core/guards/policies.guard', 'PoliciesGuard');
    } else t = addImport(t, '@core/guards/member-auth.guard', 'MemberGuard');
    if (!noInput) t = addImport(t, `./dtos/${file}.input`, `${Op}Input`);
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
  ${op}(@CurrentUser() user: ${principal}${noInput ? '' : `, @Args('input') input: ${Op}Input`}): Promise<${Op}Output> {
    return this.${svcField}.${op}(user.id${noInput ? '' : ', input'});
  }`;
    return addClassMember(t, cls, method, (body) => new RegExp(`\\b${op}\\(`).test(body));
  });

  // Service method.
  const dtos = flags.service ? '../dtos' : './dtos';
  const errorClass = errorClassOf(plan, m);
  const refusal = errorClass ? `${errorClass} from ${m}.errors.ts` : "the module's DomainError subclass";
  plan.edit(servicePath, (text) => {
    let t = noInput ? text : addImport(text, `${dtos}/${file}.input`, `type ${Op}Input`);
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
    } else if (shape === 'entity' && prisma && !noInput) {
      body = `    const ${field} = await this.prisma.${prisma}.findUnique({ where: { id: input.id } });
    return { ${field} };`;
    } else if (shape === 'entity') {
      body = `    // TODO: load it; a refusal throws ${refusal} (ENG-51, ENG-53).
    return { ${field}: null };`;
    } else {
      body = `    // TODO: do it; a refusal throws ${refusal} (ENG-51, ENG-53).
    return { ok: true };`;
    }
    const method = `  /** TODO: what ${op} does (spec reference). */
  async ${op}(${actor}: string${noInput ? '' : `, input: ${Op}Input`}): Promise<${Op}Output> {
${body}
  }`;
    return addClassMember(t, svcClass, method, (b) => new RegExp(`\\b${op}\\(`).test(b));
  });

  if (admin && !flags.permission)
    plan.warn(`${op} is guarded by PermissionKey.ADMIN_WRITE: pass --permission <KEY> for the real one`);
  if (noInput)
    plan.next(`${op} takes no input: clients call it as ${op}, without variables (ENG-58, ENG-555)`);
  plan.next('pnpm check:dto   (regenerates apps/api/schema.gql and checks the names)');
  plan.next(`pnpm gen web:graphql ${op}  /  pnpm gen mobile:graphql ${op}`);
}

// -------------------------------------------------------------------- job

const JOBS = `${MODULES}/@jobs`;
const QUEUES_FILE = `${JOBS}/contracts/queues.ts`;
const PAYLOADS_FILE = `${JOBS}/contracts/payloads.ts`;
const SCHEDULES_FILE = `${JOBS}/contracts/schedules.ts`;
const PRODUCERS_BARREL = `${JOBS}/producers/index.ts`;
const PROCESSORS = `${JOBS}/processors`;
const PROCESSORS_MODULE = `${PROCESSORS}/processors.module.ts`;
/** A lane whose handlers file lists its handlers for `ProcessorsModule` (`HOUSEKEEPING_HANDLERS`). */
const HANDLER_LIST = /^export const \w+_HANDLERS = \[/m;

/** The opening of `<key>: { name: '<lane>', jobs: {` inside QUEUES, ending on the `{` of `jobs`. */
const laneJobsRe = (key, lane) => new RegExp(`\\n\\s+${key}: \\{\\s*name: '${lane}',\\s*jobs: \\{`);

/** `<Job><suffix>` unless one of `texts` declares it already, then `<Lane><Job><suffix>` (`MarketingSendJob`). */
function freeName(texts, lane, job, suffix) {
  for (const name of [`${pascal(job)}${suffix}`, `${pascal(lane)}${pascal(job)}${suffix}`])
    if (!texts.some((t) => hasWord(t, name))) return name;
  throw new GenError(`${pascal(lane)}${pascal(job)}${suffix} is already declared: pick another job name`);
}

/** Every `<lane>.handlers.ts` and the processors module: where a handler class name must be free. */
function processorTexts(plan) {
  const lanes = readdirSync(plan.abs(PROCESSORS), { withFileTypes: true }).filter((d) => d.isDirectory());
  return [PROCESSORS_MODULE, ...lanes.map((d) => `${PROCESSORS}/${d.name}/${d.name}.handlers.ts`)]
    .filter((rel) => plan.exists(rel))
    .map((rel) => plan.read(rel));
}

/**
 * `api:job <lane> <job> --service <stem> [--module <m>] [--cron "<pattern>"]` (ENG-482..486). The
 * job name goes to `QUEUES` (the lane is created when missing, with its producer and processor),
 * its payload to `payloads.ts`, an `enqueue<Job>()` to the lane's producer, a `<Job>Handler` to
 * `<lane>.handlers.ts` and the processor's handler map. The handler calls `<Service>.<jobCamel>()`
 * of module `<m>` (default: the lane) through its barrel. `--cron` adds a `SCHEDULES` entry and
 * takes no payload or producer method. Templates: the `matches` lane (one job), `users` (several).
 */
export function apiJob(plan, [lane, job], flags) {
  assertName('lane', lane, KEBAB, 'matches');
  assertName('job name', job, KEBAB, 'send-digest');
  const stem = flags.service;
  if (!stem)
    throw new GenError(
      '--service <service-file-stem> names the service the handler calls (e.g. --service match-expiry)',
    );
  assertName('--service', stem, KEBAB, 'match-expiry');
  const m = flags.module ?? lane;
  if (flags.module) requireModule(plan, m);
  const pattern = flags.cron?.trim();
  if (flags.cron !== undefined && !/^[^\s']+( [^\s']+){4,5}$/.test(pattern ?? ''))
    throw new GenError(
      '--cron takes a 5- or 6-field cron pattern, evaluated in UTC (e.g. --cron "0 3 * * *")',
    );
  const cron = pattern !== undefined;

  const key = camel(job);
  const laneKey = camel(lane);
  const lanePath = `QUEUES.${laneKey}`;
  const value = `${lane}.${job}`;
  const Job = pascal(job);
  const procRel = `${PROCESSORS}/${lane}/${lane}.processor.ts`;
  const handlersRel = `${PROCESSORS}/${lane}/${lane}.handlers.ts`;
  const producerRel = `${JOBS}/producers/${lane}.producer.ts`;
  const schedulerId = `${lane}-${job}`;

  // QUEUES (ENG-483): the job name, and the lane when it is new. ⛔ Values are Redis keys.
  const queues = plan.read(QUEUES_FILE);
  if (queues.includes(`'${value}'`)) throw new GenError(`QUEUES already has '${value}'; nothing written`);
  const newLane = !laneJobsRe(laneKey, lane).test(queues);
  if (newLane && new RegExp(`\\n\\s+${laneKey}: \\{`).test(queues))
    throw new GenError(
      `${QUEUES_FILE}: lane ${laneKey} is not in the \`name: '${lane}', jobs: { … }\` shape`,
    );
  plan.edit(QUEUES_FILE, (text) =>
    newLane
      ? insertInBlock(
          text,
          /export const QUEUES = \{/,
          `/** TODO: what the \`${lane}\` lane runs (spec reference). */\n  ${laneKey}: {\n    name: '${lane}',\n    jobs: { ${key}: '${value}' },\n  },`,
        )
      : insertInBlock(text, laneJobsRe(laneKey, lane), `${key}: '${value}',`),
  );

  const Handler = freeName(processorTexts(plan), lane, job, 'Handler');
  const Payload = cron ? null : freeName([plan.read(PAYLOADS_FILE)], lane, job, 'Job');

  // The service the handler calls: in module `m`, exported by its barrel (ENG-475, ENG-487).
  const moduleExists = plan.exists(`${dirOf(m)}/${m}.module.ts`);
  const Module = `${pascal(m)}Module`;
  const svcField = camel(stem);
  let svcClass = `${pascal(stem)}Service`;
  let svcRel = null;
  if (moduleExists) {
    const target = serviceTarget(plan, m, stem === m ? undefined : stem);
    svcClass = target.cls;
    svcRel = target.rel;
    plan.edit(`${dirOf(m)}/${m}.module.ts`, (text) => addToModuleArray(text, 'exports', target.cls));
    plan.edit(`${dirOf(m)}/index.ts`, (text) =>
      hasWord(text, target.cls)
        ? text
        : appendLine(text, `export { ${target.cls} } from '${target.from(false)}';`),
    );
    const method = cron
      ? `  /** Runs the scheduled \`${value}\` job (TODO: spec reference): one bounded batch, never unbounded work inline (ENG-486). */
  async ${key}(): Promise<void> {
    // TODO: do one bounded batch, or find the ids and enqueue one job per id.
  }`
      : `  /** Runs a \`${value}\` job (TODO: spec reference). Idempotent: BullMQ retries a failed attempt. */
  async ${key}(id: string): Promise<void> {
    // TODO: do the work for id.
  }`;
    plan.edit(target.rel, (text) =>
      addClassMember(text, target.cls, method, (b) => new RegExp(`\\b${key}\\(`).test(b)),
    );
  } else {
    plan.warn(`module "${m}" not found (${dirOf(m)}): the handler imports ${svcClass} from @modules/${m}`);
    plan.next(
      `pnpm gen api:module ${m}${stem === m ? '' : `, pnpm gen api:service ${m} ${stem} --export`}; give ${svcClass} a ${key}() method and import ${Module} in ${PROCESSORS_MODULE} (or rerun with --module <domain-module>)`,
    );
  }

  // Payload (ENG-483) and producer (ENG-484): a scheduled job carries no data and is not enqueued.
  let Producer = `${pascal(lane)}Producer`;
  if (!cron) {
    const Union =
      (plan.exists(producerRel) && plan.read(producerRel).match(/\bQueue<(\w+)>/)?.[1]) ||
      `${pascal(lane)}Job`;
    plan.edit(PAYLOADS_FILE, (text) => {
      const iface = `/** Payload of a \`${value}\` job (TODO: spec reference). ⛔ Jobs in Redis carry this shape: add optional fields only. */
export interface ${Payload} {
  id: string;
}`;
      const union = text.match(
        new RegExp(`^export type ${Union} =\\s*\\|?\\s*(\\w+(?:\\s*\\|\\s*\\w+)*)\\s*;`, 'm'),
      );
      if (union)
        return text.replace(union[0], `${iface}\n\nexport type ${Union} = ${union[1]} | ${Payload};`);
      if (new RegExp(`\\b(type|interface) ${Union}\\b`).test(text)) {
        plan.warn(`${PAYLOADS_FILE}: ${Union} is not a plain union; add ${Payload} to it yourself`);
        return `${text.replace(/\s*$/, '')}\n\n${iface}\n`;
      }
      return `${text.replace(/\s*$/, '')}\n\n${iface}\n\nexport type ${Union} = ${Payload};\n`;
    });

    if (!plan.exists(producerRel)) {
      plan.create(
        producerRel,
        `import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import type { Queue } from 'bullmq';
import { jobId, QUEUES, type ${Union} } from '../contracts';
import { addUnique } from './enqueue';

const { jobs } = ${lanePath};

/** ENG-484: producer of the \`${lane}\` lane (TODO: spec reference). Knows how to enqueue; the caller decides what and when. */
@Injectable()
export class ${Producer} {
  constructor(@InjectQueue(${lanePath}.name) private readonly queue: Queue<${Union}>) {}
}
`,
      );
      // Global through JobsModule, which provides and exports PRODUCERS.
      plan.edit(PRODUCERS_BARREL, (text) => {
        let t = addImport(text, `./${lane}.producer`, Producer);
        t = insertInBlock(t, /^export \{/m, `${Producer},`, (b) => hasWord(b, Producer));
        return insertInBlock(t, /export const PRODUCERS = \[/, `${Producer},`, (b) => hasWord(b, Producer));
      });
    }
    plan.edit(producerRel, (text) => {
      Producer = text.match(/export class (\w+Producer)\b/)?.[1] ?? Producer;
      const jobs = /^const \{ jobs \} = QUEUES\.\w+;/m.test(text) ? 'jobs' : `${lanePath}.jobs`;
      let t = addImport(text, '../contracts', 'jobId');
      t = addImport(t, './enqueue', 'addUnique');
      const method = `  /** Enqueues \`${value}\` for \`id\` (TODO: spec reference); a run already coming is not added twice. */
  async enqueue${Job}(id: string): Promise<void> {
    await addUnique(this.queue, ${jobs}.${key}, { id }, { jobId: jobId(${jobs}.${key}, id) });
  }`;
      return addClassMember(t, Producer, method, (b) => new RegExp(`\\benqueue${Job}\\(`).test(b));
    });
  }

  // Handler (ENG-485): one class per job name, one service call; a throw retries.
  if (!plan.exists(handlersRel))
    plan.create(
      handlersRel,
      `import { Injectable } from '@nestjs/common';
import type { JobHandler } from '../job-handler';
`,
    );
  plan.edit(handlersRel, (text) => {
    let t = addImport(text, '@nestjs/common', 'Injectable');
    if (!cron) t = addImport(t, 'bullmq', 'type Job', { after: /^@nestjs\// });
    t = addImport(t, `@modules/${m}`, svcClass, { after: /^(@nestjs\/|bullmq$|@modules\/)/ });
    if (!cron)
      t = addImport(t, '../../contracts', `type ${Payload}`, { after: /^(@nestjs\/|bullmq$|@modules\/)/ });
    t = addImport(t, '../job-handler', 'type JobHandler');
    const cls = cron
      ? `/** \`${value}\` (TODO: spec reference): scheduled by \`${schedulerId}\` in SCHEDULES (ENG-486). */
@Injectable()
export class ${Handler} implements JobHandler {
  constructor(private readonly ${svcField}: ${svcClass}) {}

  handle(): Promise<unknown> {
    return this.${svcField}.${key}();
  }
}`
      : `/** \`${value}\` (TODO: spec reference). */
@Injectable()
export class ${Handler} implements JobHandler<${Payload}> {
  constructor(private readonly ${svcField}: ${svcClass}) {}

  handle(job: Job<${Payload}>): Promise<unknown> {
    return this.${svcField}.${key}(job.data.id);
  }
}`;
    // A class is not hoisted: it goes above a `<LANE>_HANDLERS` list, which then names it.
    const list = t.match(HANDLER_LIST);
    if (!list) return `${t.replace(/\s*$/, '')}\n\n${cls}\n`;
    // Above the list's own doc comment too.
    const at = t.slice(0, list.index).match(/\/\*\*(?:(?!\*\/)[\s\S])*\*\/\s*$/)?.index ?? list.index;
    t = `${t.slice(0, at)}${cls}\n\n${t.slice(at)}`;
    return insertInBlock(t, HANDLER_LIST, `${Handler},`);
  });

  // Processor (ENG-485): routes by name through dispatch(); its handler map is keyed by every job name.
  const Processor = `${pascal(lane)}Processor`;
  if (!plan.exists(procRel)) {
    plan.create(
      procRel,
      `import { Processor } from '@nestjs/bullmq';
import type { Job } from 'bullmq';
import { QUEUES, type JobNameOf } from '../../contracts';
import { dispatch, type JobHandlers } from '../job-handler';
import { LaneProcessor } from '../lane-processor';
import { ${Handler} } from './${lane}.handlers';

/** Worker of the \`${lane}\` lane (ENG-485): TODO what it runs (spec reference). */
@Processor(${lanePath}.name)
export class ${Processor} extends LaneProcessor {
  private readonly handlers: JobHandlers<JobNameOf<typeof ${lanePath}>>;

  constructor(${key}: ${Handler}) {
    super(${lanePath}.name);
    this.handlers = { [${lanePath}.jobs.${key}]: ${key} };
  }

  process(job: Job): Promise<unknown> {
    return dispatch(this.handlers, job);
  }
}
`,
    );
    plan.edit(PROCESSORS_MODULE, (text) =>
      addToModuleArray(addImport(text, `./${lane}/${lane}.processor`, Processor), 'providers', Processor),
    );
  } else {
    plan.edit(procRel, (text) => {
      const cls = text.match(/export class (\w+Processor)\b/)?.[1];
      if (!cls || !/this\.handlers = \{/.test(text)) {
        plan.warn(`${procRel}: add [${lanePath}.jobs.${key}]: ${Handler} to its handler map yourself`);
        return text;
      }
      const jobs = new RegExp(`^const \\{ jobs \\} = QUEUES\\.${laneKey};`, 'm').test(text)
        ? 'jobs'
        : `${lanePath}.jobs`;
      let t = addImport(text, `./${lane}.handlers`, Handler);
      t = addConstructorParam(t, cls, key, Handler, { modifier: '' });
      return insertInBlock(t, /this\.handlers = \{/, `[${jobs}.${key}]: ${key},`, (b) =>
        b.includes(`.${key}]`),
      );
    });
  }

  // ProcessorsModule (ENG-487): the handler (unless its lane lists them) and the domain module, by barrel.
  plan.edit(PROCESSORS_MODULE, (text) => {
    let t = text;
    if (!HANDLER_LIST.test(plan.read(handlersRel)))
      t = addToModuleArray(addImport(t, `./${lane}/${lane}.handlers`, Handler), 'providers', Handler);
    if (moduleExists)
      t = addToModuleArray(
        addImport(t, `@modules/${m}`, Module, { after: /^@modules\// }),
        'imports',
        Module,
      );
    return t;
  });

  // SCHEDULES (ENG-486): a literal cron pattern in UTC; the scheduler id is never renamed once shipped.
  if (cron) {
    plan.edit(SCHEDULES_FILE, (text) => {
      if (text.includes(`'${schedulerId}'`)) throw new GenError(`SCHEDULES already has ${schedulerId}`);
      const entry =
        laneKey === 'housekeeping' && /^const sweep = /m.test(text)
          ? `// TODO: spec reference.\n  sweep(H.jobs.${key}, '${pattern}'),`
          : `{\n    // TODO: spec reference.\n    queue: ${lanePath}.name,\n    schedulerId: '${schedulerId}',\n    job: ${lanePath}.jobs.${key},\n    pattern: '${pattern}',\n  },`;
      return insertInBlock(text, /export const SCHEDULES: readonly JobSchedule\[\] = \[/, entry);
    });
  }

  plan.next(
    `fill the handler's call: ${svcClass}.${key}()${svcRel ? ` in ${svcRel}` : ''} (TODO body); ${Handler} stays one call and throws to retry (ENG-485)`,
  );
  if (cron)
    plan.next(
      `JobSchedulesService registers '${schedulerId}' at boot (${pattern}, UTC); never rename a shipped scheduler id (ENG-486)`,
    );
  else
    plan.next(
      `call the producer from the service: constructor(private readonly ${laneKey}Jobs: ${Producer}) … await this.${laneKey}Jobs.enqueue${Job}(id)   (global, no module import; ENG-484)`,
    );
  if (newLane)
    plan.next(`describe the \`${lane}\` lane in its QUEUES comment and in ENG-476 (engineering.md)`);
  plan.next(
    `add the rule to the spec (what ${value} does${cron ? ' and when it runs' : ''}), then replace the TODO: spec reference comments (ENG-514, ENG-531)`,
  );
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
        `${lm} must have a higher MODULE_LAYER than ${m} (ENG-471, checked by pnpm --filter api check:structure)`,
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
