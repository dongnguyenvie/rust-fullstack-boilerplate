/**
 * Go API targets (apps/api/README.md *Add a module* / *Add a driver*, apps/api/CLAUDE.md): a module
 * folder (`module.go`, `model/`, `biz/`, `storage/`, `transport/http/`) listed in
 * `internal/app/modules.go`, a biz use case + huma operation pair, a queue job, a domain event (outbox), a
 * component with a driver and the suite its drivers share, a goose migration. Every file passes
 * `check:structure`, `check:openapi` and `lint` as written.
 *
 * Generated modules carry two markers the targets edit: `// gen:operations` in the transport's
 * `Register` and `// gen:jobs` in the module's `Jobs`. A hand-written module gets them by hand.
 */
import { existsSync, readdirSync } from 'node:fs';
import { addGoImport, insertAtMarker } from '../lib/go.mjs';
import { insertInBlock } from '../lib/edit.mjs';
import {
  CAMEL,
  GenError,
  KEBAB,
  assertName,
  camel,
  kebab,
  pascal,
  sentence,
  singular,
  snake,
} from '../lib/names.mjs';

const API = 'apps/api';
const MODULES_FILE = `${API}/internal/app/modules.go`;
const REGISTRY_FILE = `${API}/module/users/registry.go`;
const MIGRATIONS = `${API}/migrations`;
/** A Go package directory: lowercase letters and digits (check:structure, ls-lint `.dir: lowercase`). */
const GO_PKG = /^[a-z][a-z0-9]*$/;

const goName = (kind, value, example) => {
  if (!value || !GO_PKG.test(value))
    throw new GenError(
      `${kind} is lowercase letters and digits, a Go package (e.g. ${example}), got "${value ?? ''}"`,
    );
  return value;
};
const moduleDir = (m) => `${API}/module/${m}`;
function existingModule(plan, m) {
  goName('module', m, 'badges');
  if (!plan.exists(`${moduleDir(m)}/module.go`))
    throw new GenError(`module "${m}" not found: pnpm gen api:module ${m}`);
  return m;
}

// --------------------------------------------------------------- migration

/** `<YYYYMMDDHHMMSS>` in UTC, one second past the newest file when the clock is behind it. */
function nextStamp(plan) {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  let stamp = `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}${pad(now.getUTCSeconds())}`;
  const taken = new Set([
    ...readdirSync(plan.abs(MIGRATIONS)).map((f) => f.slice(0, 14)),
    ...[...plan.pending.keys()]
      .filter((k) => k.startsWith(`${MIGRATIONS}/`))
      .map((k) => k.slice(MIGRATIONS.length + 1, MIGRATIONS.length + 15)),
  ]);
  const newest = [...taken].sort().at(-1);
  if (newest && stamp <= newest) stamp = String(BigInt(newest) + 1n);
  while (taken.has(stamp)) stamp = String(BigInt(stamp) + 1n);
  return stamp;
}

function writeMigration(plan, m, what, { up, down }) {
  const file = `${MIGRATIONS}/${nextStamp(plan)}_${m}_${what}.sql`;
  plan.create(
    file,
    `-- ${sentence(what)} (${m}). TODO: spec reference.\n\n-- +goose Up\n${up}\n\n-- +goose Down\n${down}\n`,
  );
  plan.next(`pnpm --filter api db:migrate   (applies ${file.slice(API.length + 1)})`);
  return file;
}

/**
 * `api:migration <module> <what>`: `migrations/<YYYYMMDDHHMMSS>_<module>_<what>.sql` with goose
 * `Up` / `Down` sections (ENG-400, check:migrations).
 */
export function apiMigration(plan, [m, what]) {
  goName('module', m, 'badges');
  if (!what || !/^[a-z][a-z0-9]*(_[a-z0-9]+)*$/.test(what))
    throw new GenError(`<what> is snake_case (e.g. add_badge_level), got "${what ?? ''}"`);
  const existing = readdirSync(plan.abs(MIGRATIONS)).find((f) => f.endsWith(`_${m}_${what}.sql`));
  if (existing) throw new GenError(`${MIGRATIONS}/${existing} already exists; nothing written`);
  writeMigration(plan, m, what, {
    up: '-- TODO: the change, e.g. ALTER TABLE … ADD COLUMN …;\nSELECT 1;',
    down: '-- TODO: undo it.\nSELECT 1;',
  });
  plan.next('a table with a member-id column goes in module/users/registry.go (check:user-data, ENG-129)');
}

// ------------------------------------------------------------------ module

function moduleGo(m) {
  return `// Package ${m} is TODO: what the module owns (spec reference).
package ${m}

import (
	"github.com/danielgtaylor/huma/v2"

	"api/component/queue"
	"api/internal/platform"
	"api/module/${m}/biz"
	"api/module/${m}/storage"
	${m}http "api/module/${m}/transport/http"
)

// Module is the ${m} module.
type Module struct {
	svc     *biz.Service
	handler *${m}http.Handler
}

// New builds the module.
func New(d platform.Deps) *Module {
	svc := biz.New(storage.New(d.DB), d.Clock)
	return &Module{svc: svc, handler: &${m}http.Handler{Svc: svc, Guards: d.Guards}}
}

// Register adds the operations.
func (m *Module) Register(api huma.API) { m.handler.Register(api) }

// Jobs binds the job handlers, schedules and event listeners of the module.
func (m *Module) Jobs(r queue.Registry) {
	// gen:jobs
}
`;
}

function modelGo(m, Model, table) {
  const entity = Model
    ? `
// ${Model} is one ${kebab(Model).replace(/-/g, ' ')} (table ${table}). Ids are UUID v7 (ids.New) and
// UpdatedAt is set by the API: the database has no defaults for them.
type ${Model} struct {
	ID        string \`gorm:"primaryKey"\`
	CreatedAt time.Time
	UpdatedAt time.Time
}

// TableName is the table of ${Model}.
func (${Model}) TableName() string { return "${table}" }
`
    : '';
  return `// Package model holds the entities, limits and errors of the ${m} module.
package model

import (
${Model ? '\t"time"\n\n' : ''}\t"api/common/apperror"
)

// ErrNotFound is returned when the requested ${singular(m)} does not exist.
var ErrNotFound = apperror.NotFound("${singular(m)} not found")
${entity}`;
}

function bizGo(m) {
  return `// Package biz is the use cases of the ${m} module, one file per use case.
package biz

import (
	"api/common/clock"
)

// Store is what the use cases need from the database; a use case declares its part in its own
// file and adds it here.
type Store interface{}

// Service is the ${m} use cases.
type Service struct {
	store Store
	clock clock.Clock
}

// New returns the service.
func New(store Store, clk clock.Clock) *Service {
	return &Service{store: store, clock: clk}
}
`;
}

function storageGo(m) {
  return `// Package storage is the GORM implementation of the ${m} biz store.
package storage

import (
	"gorm.io/gorm"

	"api/module/${m}/biz"
)

// Store is the GORM store.
type Store struct{ db *gorm.DB }

var _ biz.Store = (*Store)(nil)

// New returns a store on db.
func New(db *gorm.DB) *Store { return &Store{db: db} }
`;
}

function httpGo(m) {
  return `// Package http is the REST operations of the ${m} module.
package http

import (
	"github.com/danielgtaylor/huma/v2"

	"api/middleware"
	"api/module/${m}/biz"
)

// Handler serves the ${m} operations.
type Handler struct {
	Svc    *biz.Service
	Guards *middleware.Guards
}

// Register adds the operations (each in its own file).
func (h *Handler) Register(api huma.API) {
	// gen:operations
}
`;
}

/**
 * `api:module <name> [--no-model]`: `module/<name>/` with module.go, model/, biz/, storage/ and
 * transport/http/, listed in internal/app/modules.go. With a model (default) the entity of the
 * singular name, its goose migration and a `None` entry of the member-data registry (ENG-129).
 */
export function apiModule(plan, [m], flags) {
  goName('module name', m, 'badges');
  const dir = moduleDir(m);
  if (plan.exists(`${dir}/module.go`)) throw new GenError(`${dir}/module.go already exists; nothing written`);
  const withModel = !flags['no-model'];
  const Model = withModel ? pascal(flags.model ?? singular(m)) : null;
  const table = withModel ? snake(flags.table ?? m) : null;

  plan.createNew(`${dir}/module.go`, moduleGo(m));
  plan.create(`${dir}/model/model.go`, modelGo(m, Model, table));
  plan.create(`${dir}/biz/service.go`, bizGo(m));
  plan.create(`${dir}/storage/gorm.go`, storageGo(m));
  plan.create(`${dir}/transport/http/http.go`, httpGo(m));

  plan.edit(MODULES_FILE, (text) => {
    const withImport = addGoImport(text, `api/module/${m}`);
    return insertInBlock(withImport, /return \[\]Module\{/, `${m}.New(d),`, (block) =>
      new RegExp(`\\b${m}\\.New\\(`).test(block),
    );
  });

  if (withModel) {
    writeMigration(plan, m, `create_${table}`, {
      up: `CREATE TABLE ${table} (\n  id uuid PRIMARY KEY,\n  created_at timestamptz NOT NULL,\n  updated_at timestamptz NOT NULL\n);`,
      down: `DROP TABLE ${table};`,
    });
    if (plan.exists(REGISTRY_FILE))
      plan.edit(REGISTRY_FILE, (text) =>
        text.includes(`Table: "${table}"`)
          ? text
          : insertInBlock(text, /var Registry = \[\]DataFate\{/, `{Table: "${table}", None: true},`),
      );
    plan.next(
      `${table} holds no member data yet: when it gets a member-id column, change its registry entry to Purge or Keep (module/users/registry.go, ENG-129)`,
    );
  }
  plan.next(`pnpm gen api:operation ${m} <fooBar>   (a use case and its operation)`);
  plan.next('pnpm --filter api openapi   (the document the clients generate from)');
}

// --------------------------------------------------------------- operation

const permissionConst = (key) => `PermissionKey${pascal(key.toLowerCase())}`;

/**
 * `api:operation <module> <fooBar> [--mutation] [--admin --permission <KEY>] [--paged] [--no-input] [--path <p>]`:
 * `biz/<foo_bar>.go` (the use case on Service) and `transport/http/<foo_bar>.go` (input, output and
 * the huma operation), registered at the `// gen:operations` marker.
 */
export function apiOperation(plan, [m, name], flags) {
  existingModule(plan, m);
  assertName('operation', name, CAMEL, 'createBadge');
  const admin = Boolean(flags.admin) || /^admin[A-Z]/.test(name);
  if (admin && !/^admin[A-Z]/.test(name))
    throw new GenError(`a staff operation starts with admin (adminBadges), got "${name}"`);
  const mutation = Boolean(flags.mutation);
  const paged = Boolean(flags.paged);
  if (paged && mutation) throw new GenError('--paged is for a read');
  if (paged && flags['no-input']) throw new GenError('--paged takes first / after: not with --no-input');
  let permission = null;
  if (admin) {
    const key = flags.permission;
    if (!key || !/^[A-Z][A-Z0-9_]*$/.test(key))
      throw new GenError('a staff operation needs --permission <PermissionKey member> (SUPPORT_READ)');
    permission = permissionConst(key);
    const enums =
      plan.read(`${API}/internal/enum/permission.go`) + plan.read(`${API}/internal/enum/admin.go`);
    if (!new RegExp(`\\b${permission}\\b`).test(enums))
      throw new GenError(`no enum.${permission} in internal/enum: --permission is a PermissionKey member`);
  }
  const Op = pascal(name);
  const file = snake(name);
  const bare = admin ? camel(name.slice('admin'.length)) : name;
  const withID = !mutation && !paged && !flags['no-input'];
  const path = flags.path ?? `${admin ? '/admin' : ''}/${kebab(m)}/${kebab(bare)}${withID ? '/{id}' : ''}`;
  if (!/^(\/([a-z0-9]+(-[a-z0-9]+)*|\{[a-z][a-zA-Z0-9]*\}))+$/.test(path))
    throw new GenError(`--path is kebab-case segments under /v1 without it (/badges/{id}), got "${path}"`);
  const tag = admin ? `admin-${m}` : m;
  const bizRel = `${moduleDir(m)}/biz/${file}.go`;
  const httpRel = `${moduleDir(m)}/transport/http/${file}.go`;
  if (plan.exists(httpRel)) throw new GenError(`${httpRel} already exists; nothing written`);

  // biz: the use case.
  const bizImports = ['"context"', ...(paged ? ['', '"api/common/paging"'] : [])];
  let bizBody;
  if (paged)
    bizBody = `// ${Op}Row is one row of ${Op}.
type ${Op}Row struct {
	ID string
}

// ${Op} lists TODO (spec reference), newest first.
func (s *Service) ${Op}(ctx context.Context, in paging.Input) (paging.Page[${Op}Row], error) {
	return paging.Build([]${Op}Row{}, in, func(r ${Op}Row) any { return r.ID })
}
`;
  else
    bizBody = `// ${Op}Input is the input of ${Op}.
type ${Op}Input struct {
${mutation ? '\tName string' : withID ? '\tID string' : ''}
}

// ${Op}Result is the result of ${Op}.
type ${Op}Result struct {
	OK bool
}

// ${Op} TODO: what it does (spec reference).
func (s *Service) ${Op}(ctx context.Context, in ${Op}Input) (${Op}Result, error) {
	return ${Op}Result{OK: true}, nil
}
`;
  plan.createNew(
    bizRel,
    `package biz\n\nimport (\n${bizImports.map((i) => (i ? `\t${i}` : '')).join('\n')}\n)\n\n${bizBody}`,
  );

  // transport: input, output, operation.
  const imports = ['"context"', 'nethttp "net/http"', '', '"github.com/danielgtaylor/huma/v2"', ''];
  if (paged) imports.push('"api/common/paging"');
  if (admin) imports.push('"api/internal/enum"');
  imports.push('"api/middleware"', `"api/module/${m}/biz"`);
  let input;
  if (paged) input = `// ${Op}Input is the input of ${name}.\ntype ${Op}Input struct {\n\tpaging.Input\n}\n`;
  else if (mutation)
    input = `// ${Op}Input is the input of ${name}.\ntype ${Op}Input struct {\n\tBody struct {\n\t\tName string \`json:"name" minLength:"1" maxLength:"100" doc:"TODO"\`\n\t}\n}\n`;
  else if (withID)
    input = `// ${Op}Input is the input of ${name}.\ntype ${Op}Input struct {\n\tID string \`path:"id" format:"uuid"\`\n}\n`;
  else input = '';
  const output = paged
    ? `// ${Op}Item is one item of ${name}.
type ${Op}Item struct {
	ID string \`json:"id"\`
}

// ${Op}Output is the output of ${name}: a page.
type ${Op}Output struct {
	Body struct {
		Data     []${Op}Item     \`json:"data"\`
		PageInfo paging.PageInfo \`json:"pageInfo"\`
	}
}
`
    : `// ${Op}Output is the output of ${name}.
type ${Op}Output struct {
	Body struct {
		OK bool \`json:"ok"\`
	}
}
`;
  const inType = input ? `*${Op}Input` : '*struct{}';
  const inName = input ? 'in' : '_';
  const guards = admin
    ? `Security: middleware.AdminSecurity, Middlewares: huma.Middlewares{h.Guards.AdminAuth(api), middleware.RequirePermission(api, enum.${permission})},`
    : 'Security: middleware.MemberSecurity, Middlewares: huma.Middlewares{h.Guards.MemberAuth(api)},';
  let call;
  if (paged)
    call = `page, err := h.Svc.${Op}(ctx, in.Input)
		if err != nil {
			return nil, err
		}
		out := &${Op}Output{}
		out.Body.Data = make([]${Op}Item, 0, len(page.Data))
		for _, r := range page.Data {
			out.Body.Data = append(out.Body.Data, ${Op}Item{ID: r.ID})
		}
		out.Body.PageInfo = page.PageInfo
		return out, nil`;
  else
    call = `res, err := h.Svc.${Op}(ctx, biz.${Op}Input{${mutation ? 'Name: in.Body.Name' : withID ? 'ID: in.ID' : ''}})
		if err != nil {
			return nil, err
		}
		out := &${Op}Output{}
		out.Body.OK = res.OK
		return out, nil`;
  const method = mutation ? 'nethttp.MethodPost' : 'nethttp.MethodGet';
  const register = `func (h *Handler) register${Op}(api huma.API) {
	huma.Register(api, huma.Operation{
		OperationID: "${name}", Method: ${method}, Path: "${path}",
		Summary: "TODO: ${sentence(bare)} (spec reference)", Tags: []string{"${tag}"},
		${guards}
	}, func(ctx context.Context, ${inName} ${inType}) (*${Op}Output, error) {
		${call}
	})
}
`;
  const usesBiz = !paged;
  const finalImports = usesBiz ? imports : imports.filter((i) => i !== `"api/module/${m}/biz"`);
  plan.createNew(
    httpRel,
    `package http\n\nimport (\n${finalImports.map((i) => (i ? `\t${i}` : '')).join('\n')}\n)\n\n${input ? `${input}\n` : ''}${output}\n${register}`,
  );
  const transport = `${moduleDir(m)}/transport/http/http.go`;
  plan.edit(transport, (text) =>
    insertAtMarker(text, 'operations', `h.register${Op}(api)`, {
      file: transport,
      present: (t) => t.includes(`h.register${Op}(api)`),
    }),
  );
  plan.next(`fill biz/${file}.go and the input / output of transport/http/${file}.go (spec reference)`);
  plan.next(
    'pnpm --filter api openapi   (then the clients: pnpm --filter web api:generate, pnpm --filter mobile api:generate)',
  );
}

// --------------------------------------------------------------------- job

/**
 * `api:job <module> <name> [--cron "<5-field spec>"]`: the job name (and schedule) in
 * `model/jobs.go`, its payload, `biz/<name>_job.go` (`Enqueue<Name>` and `Service.Run<Name>`) and the
 * handler bound at the `// gen:jobs` marker of module.go (ENG-482..486).
 */
export function apiJob(plan, [m, name], flags) {
  existingModule(plan, m);
  assertName('job', name, KEBAB, 'send-digest');
  const cron = flags.cron;
  if (cron !== undefined && cron.trim().split(/\s+/).length !== 5)
    throw new GenError('--cron is a 5-field cron spec in UTC ("0 3 * * *")');
  const P = pascal(name);
  const jobsRel = `${moduleDir(m)}/model/jobs.go`;
  const bizRel = `${moduleDir(m)}/biz/${snake(name)}_job.go`;
  if (plan.exists(bizRel)) throw new GenError(`${bizRel} already exists; nothing written`);
  const jobName = `${m}.${name}`;
  const decl = cron
    ? `
// Job${P} is the ${name} job, run on Schedule${P}.
const (
	Job${P}      = "${jobName}"
	Schedule${P} = "${m}-${name}"
	Cron${P}     = "${cron}"
)
`
    : `
// Job${P} is the ${name} job.
const Job${P} = "${jobName}"

// ${P}Job is the payload of Job${P}.
type ${P}Job struct {
	ID string \`json:"id"\`
}
`;
  if (plan.exists(jobsRel))
    plan.edit(jobsRel, (text) => (text.includes(`Job${P} `) ? text : `${text.replace(/\s*$/, '\n')}${decl}`));
  else plan.create(jobsRel, `package model\n\n// Jobs of the ${m} module (ENG-483).\n${decl}`);

  const bizSource = cron
    ? `package biz

import (
	"context"
)

// Run${P} runs Job${P} on its schedule. TODO: what it does (spec reference).
func (s *Service) Run${P}(ctx context.Context) error {
	return nil
}
`
    : `package biz

import (
	"context"
	"encoding/json"

	"api/component/queue"
	"api/module/${m}/model"
)

// Enqueue${P} enqueues Job${P}; while one waits for the same id, another is not added.
func Enqueue${P}(ctx context.Context, jobs queue.Enqueuer, p model.${P}Job) error {
	raw, err := json.Marshal(p)
	if err != nil {
		return err
	}
	_, err = jobs.Enqueue(ctx, model.Job${P}, raw, queue.WithID(model.Job${P}+":"+p.ID))
	return err
}

// Run${P} runs Job${P}. TODO: what it does (spec reference).
func (s *Service) Run${P}(ctx context.Context, p model.${P}Job) error {
	return nil
}
`;
  plan.createNew(bizRel, bizSource);

  const moduleRel = `${moduleDir(m)}/module.go`;
  const handler = cron
    ? [
        `r.Register(model.Job${P}, func(ctx context.Context, _ queue.Job) error { return m.svc.Run${P}(ctx) })`,
        `_ = r.Schedule(model.Schedule${P}, model.Cron${P}, model.Job${P}, nil)`,
      ]
    : [
        `r.Register(model.Job${P}, func(ctx context.Context, j queue.Job) error {`,
        `\tvar p model.${P}Job`,
        '\tif err := json.Unmarshal(j.Payload, &p); err != nil {',
        '\t\treturn queue.Permanent(err)',
        '\t}',
        `\treturn m.svc.Run${P}(ctx, p)`,
        '})',
      ];
  plan.edit(moduleRel, (text) => {
    let out = insertAtMarker(text, 'jobs', handler, {
      file: moduleRel,
      present: (t) => t.includes(`r.Register(model.Job${P},`),
    });
    out = addGoImport(out, 'context');
    if (!cron) out = addGoImport(out, 'encoding/json');
    return addGoImport(out, `api/module/${m}/model`);
  });
  plan.next(
    cron
      ? `the schedule runs ${jobName} at "${cron}" UTC in the worker role (cmd/api, or cmd/worker)`
      : `enqueue it from a use case: biz.Enqueue${P}(ctx, jobs, model.${P}Job{ID: …}) with the queue.Enqueuer of platform.Deps (d.Jobs)`,
  );
}

// ------------------------------------------------------------------- event

/**
 * `const Lane = "<m>"` in the module's model (ENG-476) unless a model file declares it already;
 * listeners register on it (events.Listen).
 */
function ensureLane(plan, m) {
  const dir = `${moduleDir(m)}/model`;
  const onDisk = existsSync(plan.abs(dir)) ? readdirSync(plan.abs(dir)).map((f) => `${dir}/${f}`) : [];
  const pending = [...plan.pending.keys()].filter((k) => k.startsWith(`${dir}/`));
  const files = [...new Set([...onDisk, ...pending])].filter((f) => f.endsWith('.go') && plan.exists(f));
  if (files.some((f) => /^\s*(const\s+)?Lane\s*=/m.test(plan.read(f)))) return;
  const decl = `
// Lane is the queue lane of this module's jobs and listeners (ENG-476).
const Lane = "${m}"
`;
  const rel = `${dir}/events.go`;
  if (plan.exists(rel)) plan.edit(rel, (text) => `${text.replace(/\s*$/, '\n')}${decl}`);
  else plan.create(rel, `package model\n${decl}`);
}

/** Adds the topic and its payload to `model/events.go` of module `m` (idempotent). */
function addTopic(plan, m, name, P) {
  const rel = `${moduleDir(m)}/model/events.go`;
  const decl = `
// Topic${P} is published by the ${m} module, in the transaction of the change, when TODO (spec
// reference).
const Topic${P} = "${m}.${name}"

// ${P}Event is the payload of Topic${P}: ids and the fields listeners need, stored as JSON (ENG-91).
type ${P}Event struct {
	ID string \`json:"id"\`
}
`;
  if (plan.exists(rel))
    plan.edit(rel, (text) => (text.includes(`Topic${P} `) ? text : `${text.replace(/\s*$/, '\n')}${decl}`));
  else plan.create(rel, `package model\n\n// Events of the ${m} module (ENG-91).\n${decl}`);
}

/** Re-exports the topic and its payload from `port/events.go` of module `m` (ENG-475, idempotent). */
function addPortTopic(plan, m, P) {
  const rel = `${moduleDir(m)}/port/events.go`;
  const decl = `
// Topic${P} is model.Topic${P}, for the modules that listen to it.
const Topic${P} = model.Topic${P}

// ${P}Event is the payload of Topic${P}.
type ${P}Event = model.${P}Event
`;
  if (plan.exists(rel))
    plan.edit(rel, (text) =>
      text.includes(`Topic${P} `)
        ? text
        : addGoImport(`${text.replace(/\s*$/, '\n')}${decl}`, `api/module/${m}/model`),
    );
  else {
    // The package comment goes in port.go; a module without one gets it here.
    const doc = plan.exists(`${moduleDir(m)}/port/port.go`)
      ? ''
      : `// Package port is what other modules may use of the ${m} module (ENG-475).\n`;
    plan.create(
      rel,
      `${doc}package port\n\nimport "api/module/${m}/model"\n\n// Events of the ${m} module other modules listen to (ENG-91, ENG-475).\n${decl}`,
    );
  }
}

/**
 * `api:event <module> <pastTenseCamel> [--listen <module>]`: `Topic<Event>` and `<Event>Event` in
 * `model/events.go`, their re-export in `port/events.go`, and `biz.Publish<Event>`, which stores the
 * event in the outbox inside the transaction ctx carries (component/events, ENG-91). `--listen <m>`
 * adds the use case `On<Event>` to the biz of <m> and registers it with `events.Listen` at the
 * `// gen:jobs` marker: the job `<m>.on-<topic-kebab>` on the lane of <m>, run once per event,
 * at least once (ENG-474). Another module reads the topic and payload from the publisher's port.
 */
export function apiEvent(plan, [m, name], flags) {
  existingModule(plan, m);
  assertName('event', name, CAMEL, 'created');
  const P = `${pascal(singular(m))}${pascal(name)}`;
  const publishRel = `${moduleDir(m)}/biz/${snake(P)}_event.go`;
  addTopic(plan, m, name, P);
  addPortTopic(plan, m, P);
  plan.create(
    publishRel,
    `package biz

import (
	"context"

	"api/component/events"
	"api/module/${m}/model"
)

// Publish${P} stores Topic${P} in the outbox, inside the transaction ctx carries, so it commits or
// rolls back with the change; return its error from the transaction (ENG-91).
func Publish${P}(ctx context.Context, pub events.Publisher, e model.${P}Event) error {
	return pub.Publish(ctx, model.Topic${P}, e)
}
`,
  );
  plan.next(
    `publish it inside the use case's transaction (store.InTx): biz.Publish${P}(ctx, d.Events, model.${P}Event{ID: …}) with the events.Publisher of platform.Deps`,
  );

  if (!flags.listen) return;
  const l = existingModule(plan, flags.listen);
  const same = l === m;
  ensureLane(plan, l);
  const ref = same ? 'model' : `${m}port`;
  const onRel = `${moduleDir(l)}/biz/on_${snake(P)}.go`;
  plan.createNew(
    onRel,
    `package biz

import (
	"context"

	${same ? `"api/module/${m}/model"` : `${m}port "api/module/${m}/port"`}
)

// On${P} handles Topic${P} of the ${m} module. TODO: what it does (spec reference). It runs at least
// once per event, so it is idempotent; an error retries it (ENG-474).
func (s *Service) On${P}(ctx context.Context, e ${ref}.${P}Event) error {
	if e.ID == "" {
		return nil
	}
	return nil
}
`,
  );
  const moduleRel = `${moduleDir(l)}/module.go`;
  plan.edit(moduleRel, (text) => {
    let out = insertAtMarker(text, 'jobs', [`events.Listen(r, model.Lane, ${ref}.Topic${P}, m.svc.On${P})`], {
      file: moduleRel,
      present: (t) => t.includes(`${ref}.Topic${P}, m.svc.On${P})`),
    });
    out = addGoImport(out, 'api/component/events');
    out = addGoImport(out, `api/module/${l}/model`);
    if (!same) out = addGoImport(out, `api/module/${m}/port`, `${m}port`);
    return out;
  });
  plan.next(
    `fill On${P} in module/${l}/biz/on_${snake(P)}.go; the events relay enqueues it as ${l}.on-${kebab(m)}-${kebab(name)} where the workers run`,
  );
}

// --------------------------------------------------------------- component

/**
 * `api:component <name> <driver>`: `component/<name>/<name>.go` (the interface), the driver
 * `component/<name>/<driver>/` and `component/<name>/<name>test/` (the suite every driver's tests run).
 * An existing component gets only the new driver.
 */
export function apiComponent(plan, [name, driver]) {
  goName('component', name, 'search');
  goName('driver', driver, 'memory');
  const dir = `${API}/component/${name}`;
  const P = pascal(name);
  const driverRel = `${dir}/${driver}/${driver}.go`;
  if (plan.exists(driverRel)) throw new GenError(`${driverRel} already exists; nothing written`);
  const fresh = plan.create(
    `${dir}/${name}.go`,
    `// Package ${name} is TODO: what the component does (spec reference). Implementations live in
// sub-packages (${driver}/, …) and behave the same: each passes the suite of ${name}test.
package ${name}

import "context"

// ${P} is the ${name} component.
type ${P} interface {
	// Ping reports whether the backend answers. TODO: the real methods.
	Ping(ctx context.Context) error
	// Close releases the resources.
	Close() error
}
`,
  );
  if (!fresh) plan.warn(`${dir}/${name}.go exists: implement its interface in ${driverRel}`);
  plan.create(
    `${dir}/${name}test/suite.go`,
    `// Package ${name}test is the behaviour every ${name} driver shares: each driver's tests call Run.
package ${name}test

import (
	"testing"

	"api/component/${name}"
)

// Run runs the shared suite against the drivers newDriver makes.
func Run(t *testing.T, newDriver func(t *testing.T) ${name}.${P}) {
	t.Run("ping", func(t *testing.T) {
		d := newDriver(t)
		t.Cleanup(func() { _ = d.Close() })
		if err := d.Ping(t.Context()); err != nil {
			t.Fatalf("Ping: %v", err)
		}
	})
}
`,
  );
  plan.createNew(
    driverRel,
    `// Package ${driver} is the ${driver} driver of the ${name} component.
package ${driver}

import (
	"context"

	"api/component/${name}"
)

// Driver is the ${driver} ${name}.
type Driver struct{}

var _ ${name}.${P} = (*Driver)(nil)

// New returns the driver.
func New() *Driver { return &Driver{} }

// Ping implements ${name}.${P}.
func (d *Driver) Ping(ctx context.Context) error { return ctx.Err() }

// Close implements ${name}.${P}.
func (d *Driver) Close() error { return nil }
`,
  );
  plan.create(
    `${dir}/${driver}/${driver}_test.go`,
    `package ${driver}_test

import (
	"testing"

	"api/component/${name}"
	"api/component/${name}/${driver}"
	"api/component/${name}/${name}test"
)

func TestDriver(t *testing.T) {
	${name}test.Run(t, func(*testing.T) ${name}.${P} { return ${driver}.New() })
}
`,
  );
  plan.next(
    `pick the driver in internal/config (${name.toUpperCase()}_DRIVER, .env.example) and internal/app/deps.go; a module receives it through platform.Deps`,
  );
}
