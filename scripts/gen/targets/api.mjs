/**
 * Go API targets (apps/api/README.md *Add a module* / *Add a driver*, apps/api/CLAUDE.md): a module
 * in the shape of `module/matches` (ENG-350, ENG-517) listed in `internal/app/modules.go`, a biz use
 * case + huma operation pair, a queue job, a domain event (outbox), a component with a driver and the
 * suite its drivers share, a goose migration. Every file passes `check:structure`, `check:openapi`
 * and `lint` as written.
 *
 * Modules carry three markers the targets edit: `// gen:store` in biz.Store (biz/deps.go),
 * `// gen:operations` in the transport's `Register` (transport/http/routes.go) and `// gen:jobs` in
 * the module's `Jobs`. A module converted by hand gets them by hand.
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
//
// The shape of ENG-350 / D8, the one `module/matches` shows: module.go (`New(d, Providers{})`,
// Register, Jobs), model/ (one file per entity, errors.go, events.go, jobs.go, constants.go),
// biz/deps.go (`Deps`, `Store` = every use case's store) and one file per use case, storage/store.go
// (`Store`, `New`, `InTx`) and one file per table, transport/http/routes.go, schemas.go and one file
// per operation, port/port.go.

function moduleGo(m) {
  return `// Package ${m} is TODO: what the module owns (spec reference).
package ${m}

import (
	"github.com/danielgtaylor/huma/v2"

	"api/component/queue"
	"api/internal/platform"
	"api/middleware"
	"api/module/${m}/biz"
	"api/module/${m}/storage"
	${m}http "api/module/${m}/transport/http"
)

// Providers are what other modules provide (ENG-473, ENG-571): one field per interface biz
// declares, copied into biz.Deps; internal/app checks at boot that none is nil.
type Providers struct{}

// Module is the ${m} module.
type Module struct {
	store  *storage.Store
	deps   biz.Deps
	guards *middleware.Guards
}

// New builds the module.
func New(d platform.Deps, p Providers) *Module {
	return &Module{
		store:  storage.New(d.DB),
		guards: d.Guards,
		deps:   biz.Deps{Clock: d.Clock, Log: d.Log, Events: d.Events, Jobs: d.Jobs},
	}
}

// Register adds the operations to the /v1 group.
func (m *Module) Register(api huma.API) {
	(&${m}http.Handler{Store: m.store, Deps: m.deps, Guards: m.guards}).Register(api)
}

// Jobs binds the job handlers, schedules and event listeners of the module (lane model.Lane).
func (m *Module) Jobs(r queue.Registry) {
	// gen:jobs
}
`;
}

function modelErrorsGo(m) {
  return `// Package model holds the ${m} module's entities, errors, events, jobs and constants.
package model

import (
	"api/common/apperror"
)

// ErrNotFound is returned when the requested ${singular(m)} does not exist.
var ErrNotFound = apperror.NotFound("${singular(m)} not found")
`;
}

function modelEntityGo(Model, table) {
  return `package model

import "time"

// ${Model} is one ${kebab(Model).replace(/-/g, ' ')} (table ${table}). Ids are UUID v7 (ids.New) and
// UpdatedAt is set by the API: the database has no defaults for them.
type ${Model} struct {
	ID        string \`gorm:"column:id;primaryKey"\`
	CreatedAt time.Time \`gorm:"column:created_at"\`
	UpdatedAt time.Time \`gorm:"column:updated_at"\`
}

// TableName is the table of ${Model}.
func (${Model}) TableName() string { return "${table}" }
`;
}

const modelEventsGo = (m) => `package model

// Domain events of the ${m} module (ENG-91): pnpm gen api:event ${m} <pastTenseCamel> adds each
// topic and its payload here, re-exported from port/events.go for listeners.
`;

const modelJobsGo = (m) => `package model

// Lane is the queue lane of this module's jobs and listeners (ENG-476): pnpm gen api:job ${m}
// <job-name> adds each job name and payload here.
const Lane = "${m}"
`;

const modelConstantsGo = (m) => `package model

// Limits and values of the ${m} module (TODO: spec reference). A value a client needs lives in
// packages/core (ENG-104).
`;

function bizDepsGo(m) {
  return `// Package biz is the use cases of the ${m} module, one file each (ENG-350, ENG-481). A use case
// declares the store and provider interfaces it needs in its own file (ENG-473).
package biz

import (
	"log/slog"

	"api/common/clock"
	"api/component/events"
	"api/component/queue"
)

// Store is the ${m} storage: every use case's store (storage.Store implements it).
type Store interface {
	// gen:store
}

// Deps are the components and providers the use cases share.
type Deps struct {
	Clock  clock.Clock
	Log    *slog.Logger
	Events events.Publisher
	Jobs   queue.Enqueuer
}
`;
}

function storageStoreGo(m) {
  return `// Package storage is the ${m} module's persistence with GORM: every query starts from
// dbtx.Conn, so it joins the transaction ctx carries (ENG-489).
package storage

import (
	"context"

	"gorm.io/gorm"

	"api/common/dbtx"
	"api/module/${m}/biz"
)

// Store implements biz.Store.
type Store struct{ db *gorm.DB }

var _ biz.Store = (*Store)(nil)

// New returns a store on db.
func New(db *gorm.DB) *Store { return &Store{db: db} }

// InTx runs fn in a transaction, a savepoint when ctx already carries one (ENG-489).
func (s *Store) InTx(ctx context.Context, fn func(ctx context.Context) error) error {
	return dbtx.Run(ctx, s.db, fn)
}
`;
}

function storageTableGo(m, Model) {
  return `package storage

import (
	"context"

	"api/common/dbtx"
	"api/common/ids"
	"api/module/${m}/model"
)

// Find${Model} is one ${kebab(Model).replace(/-/g, ' ')} by id, or nil.
func (s *Store) Find${Model}(ctx context.Context, id string) (*model.${Model}, error) {
	if !ids.Valid(id) {
		return nil, nil
	}
	return dbtx.First[model.${Model}](dbtx.Conn(ctx, s.db).Where("id = ?", id))
}
`;
}

function routesGo(m) {
  return `// Package http is the REST operations of the ${m} module, one file per operation (ENG-355).
package http

import (
	"github.com/danielgtaylor/huma/v2"

	"api/middleware"
	"api/module/${m}/biz"
)

// Handler builds each operation's use case from the module's store and deps.
type Handler struct {
	Store  biz.Store
	Deps   biz.Deps
	Guards *middleware.Guards
}

// Register adds the operations to api (the /v1 group).
func (h *Handler) Register(api huma.API) {
	// gen:operations
}
`;
}

const schemasGo = (m) => `package http

// Wire structs several operations of the ${m} module share, each with its biz → wire mapper next to
// it (ENG-352); an operation's own request and response structs sit in its file.
`;

const portGo = (
  m,
) => `// Package port is what other modules may use of the ${m} module (ENG-475): adapters over its use
// cases that internal/app hands to the consumers' interfaces. TODO: spec reference.
package port
`;

/**
 * `api:module <name> [--no-model]`: `module/<name>/` in the shape of `module/matches` (ENG-350),
 * listed in internal/app/modules.go with its Providers checked at boot. With a model (default) the
 * entity of the singular name, its storage file, its goose migration and a `None` entry of the
 * member-data registry (ENG-129).
 */
export function apiModule(plan, [m], flags) {
  goName('module name', m, 'badges');
  const dir = moduleDir(m);
  if (plan.exists(`${dir}/module.go`)) throw new GenError(`${dir}/module.go already exists; nothing written`);
  const withModel = !flags['no-model'];
  const Model = withModel ? pascal(flags.model ?? singular(m)) : null;
  const table = withModel ? snake(flags.table ?? m) : null;

  plan.createNew(`${dir}/module.go`, moduleGo(m));
  plan.create(`${dir}/model/errors.go`, modelErrorsGo(m));
  if (withModel) plan.create(`${dir}/model/${snake(Model)}.go`, modelEntityGo(Model, table));
  plan.create(`${dir}/model/events.go`, modelEventsGo(m));
  plan.create(`${dir}/model/jobs.go`, modelJobsGo(m));
  plan.create(`${dir}/model/constants.go`, modelConstantsGo(m));
  plan.create(`${dir}/biz/deps.go`, bizDepsGo(m));
  plan.create(`${dir}/storage/store.go`, storageStoreGo(m));
  if (withModel) plan.create(`${dir}/storage/${table}.go`, storageTableGo(m, Model));
  plan.create(`${dir}/transport/http/routes.go`, routesGo(m));
  plan.create(`${dir}/transport/http/schemas.go`, schemasGo(m));
  plan.create(`${dir}/port/port.go`, portGo(m));

  plan.edit(MODULES_FILE, (text) => {
    const withImport = addGoImport(text, `api/module/${m}`);
    return insertInBlock(
      withImport,
      /return \[\]Module\{/,
      `${m}.New(d, provide("${m}", ${m}.Providers{})),`,
      (block) => new RegExp(`\\b${m}\\.New\\(`).test(block),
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
  plan.next(
    'another module it needs: an interface in the biz file that uses it, a Providers field, wired in internal/app/modules.go (ENG-473, ENG-571)',
  );
  plan.next('pnpm --filter api openapi   (the document the clients generate from)');
}

// --------------------------------------------------------------- use case

/** A module on the D8 shape: its biz/deps.go has the `// gen:store` marker. */
function d8Module(plan, m) {
  const deps = `${moduleDir(m)}/biz/deps.go`;
  if (!plan.exists(deps) || !plan.read(deps).includes('// gen:store'))
    throw new GenError(
      `module "${m}" is not on the module convention yet (no "// gen:store" in biz/deps.go, ENG-350): convert it as module/matches shows, then rerun`,
    );
  return deps;
}

/** Adds the use case's store interface to biz.Store (idempotent). */
function addToStore(plan, m, iface) {
  const deps = `${moduleDir(m)}/biz/deps.go`;
  plan.edit(deps, (text) =>
    insertAtMarker(text, 'store', iface, {
      file: deps,
      present: (t) => new RegExp(`^\\s*${iface}\\s*$`, 'm').test(t),
    }),
  );
}

/**
 * One use case file of biz (ENG-350, ENG-473, ENG-481): its store interface, its types, the struct
 * on `Deps` with `New<P>` and `Run`.
 */
function useCaseGo({ P, doc, imports = [], types = '', run }) {
  const imps = ['"context"', ...imports];
  const std = imps.filter((i) => !i.includes('api/'));
  const local = imps.filter((i) => i.includes('api/'));
  const block = [...std.map((i) => `\t${i}`), ...(local.length ? ['', ...local.map((i) => `\t${i}`)] : [])];
  return `package biz

import (
${block.join('\n')}
)

// ${P}Store is what ${P} needs from storage. TODO: its queries, e.g.
// Find(ctx context.Context, id string) (*model.X, error).
type ${P}Store interface{}
${types}
// ${P} ${doc}
type ${P} struct {
	store ${P}Store
	d     Deps
}

// New${P} returns the use case.
func New${P}(store ${P}Store, d Deps) *${P} { return &${P}{store: store, d: d} }

${run}`;
}

// --------------------------------------------------------------- operation

const permissionConst = (key) => `PermissionKey${pascal(key.toLowerCase())}`;

/**
 * `api:operation <module> <fooBar> [--mutation] [--admin --permission <KEY>] [--paged] [--no-input] [--path <p>]`:
 * `biz/<foo_bar>.go` (the use case `FooBar` with its store interface, added to biz.Store) and
 * `transport/http/<foo_bar>.go` (input, the `FooBarRequest` / `FooBarResponse` wire structs, the
 * biz → wire mapper and the huma operation on common/httpx), registered at the `// gen:operations`
 * marker of routes.go (ENG-58..62, ENG-352, ENG-355).
 */
export function apiOperation(plan, [m, name], flags) {
  existingModule(plan, m);
  assertName('operation', name, CAMEL, 'createBadge');
  d8Module(plan, m);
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
  const op = camel(name);
  const file = snake(name);
  const bare = admin ? camel(name.slice('admin'.length)) : name;
  const withID = !mutation && !paged && !flags['no-input'];
  const path = flags.path ?? `${admin ? '/admin' : ''}/${kebab(m)}/${kebab(bare)}${withID ? '/{id}' : ''}`;
  if (!/^(\/([a-z0-9]+(-[a-z0-9]+)*|\{[a-z][a-zA-Z0-9]*\}))+$/.test(path))
    throw new GenError(`--path is kebab-case segments under /v1 without it (/badges/{id}), got "${path}"`);
  const tag = admin ? `admin-${m}` : m;
  const bizRel = `${moduleDir(m)}/biz/${file}.go`;
  const httpRel = `${moduleDir(m)}/transport/http/${file}.go`;
  const routes = `${moduleDir(m)}/transport/http/routes.go`;
  if (plan.exists(httpRel)) throw new GenError(`${httpRel} already exists; nothing written`);
  if (plan.exists(bizRel)) throw new GenError(`${bizRel} already exists; nothing written`);
  if (!plan.exists(routes))
    throw new GenError(`${routes} not found: module "${m}" is not on the module convention yet (ENG-355)`);

  // biz: the use case. A member operation carries the viewer; a staff one is checked by its guards.
  const inputFields = [
    ...(admin ? [] : ['\tViewerID string']),
    ...(mutation ? ['\tName     string'] : withID ? ['\tID       string'] : []),
    ...(paged ? ['\tPage     paging.Input'] : []),
  ];
  let types = `
// ${Op}Input is the input of ${Op}.
type ${Op}Input struct {
${inputFields.join('\n')}
}
`;
  let run;
  if (paged) {
    types += `
// ${Op}Row is one row of ${Op}.
type ${Op}Row struct {
	ID string
}
`;
    run = `// Run reads one page, newest first.
func (u *${Op}) Run(ctx context.Context, in ${Op}Input) (paging.Page[${Op}Row], error) {
	return paging.Build([]${Op}Row{}, in.Page, func(r ${Op}Row) any { return r.ID })
}
`;
  } else {
    types += `
// ${Op}Result is the result of ${Op}.
type ${Op}Result struct {
	OK bool
}
`;
    run = `// Run runs the use case.
func (u *${Op}) Run(ctx context.Context, in ${Op}Input) (${Op}Result, error) {
	return ${Op}Result{OK: true}, nil
}
`;
  }
  plan.createNew(
    bizRel,
    useCaseGo({
      P: Op,
      doc: `is TODO: what it does (spec reference).`,
      imports: paged ? ['"api/common/paging"'] : [],
      types,
      run,
    }),
  );
  addToStore(plan, m, `${Op}Store`);

  // transport: input, wire structs, mapper, operation.
  const imports = [
    '"context"',
    '"net/http"',
    '',
    '"github.com/danielgtaylor/huma/v2"',
    '',
    '"api/common/httpx"',
  ];
  if (paged) imports.push('"api/common/paging"');
  if (admin) imports.push('"api/internal/enum"');
  imports.push('"api/middleware"', `"api/module/${m}/biz"`);
  let input = '';
  if (paged)
    input = `// ${Op}Input is the input of ${op}.
type ${Op}Input struct {
	paging.Input
}
`;
  else if (mutation)
    input = `// ${Op}Input is the input of ${op}.
type ${Op}Input struct {
	Body ${Op}Request
}

// ${Op}Request is the request body of ${op}.
type ${Op}Request struct {
	Name string \`json:"name" minLength:"1" maxLength:"100" doc:"TODO"\`
}
`;
  else if (withID)
    input = `// ${Op}Input is the input of ${op}.
type ${Op}Input struct {
	ID string \`path:"id" format:"uuid"\`
}
`;
  const response = paged
    ? `// ${Op}Item is one item of ${op}.
type ${Op}Item struct {
	ID string \`json:"id"\`
}

// ${Op}Response is the response body of ${op}: a page (ENG-61).
type ${Op}Response struct {
	Data     []${Op}Item     \`json:"data"\`
	PageInfo paging.PageInfo \`json:"pageInfo"\`
}

// ${op}ResponseOf maps the use case's page to the wire (ENG-352).
func ${op}ResponseOf(p paging.Page[biz.${Op}Row]) ${Op}Response {
	out := ${Op}Response{Data: make([]${Op}Item, len(p.Data)), PageInfo: p.PageInfo}
	for i, r := range p.Data {
		out.Data[i] = ${Op}Item{ID: r.ID}
	}
	return out
}
`
    : `// ${Op}Response is the response body of ${op}.
type ${Op}Response struct {
	OK bool \`json:"ok"\`
}

// ${op}ResponseOf maps the use case's result to the wire (ENG-352).
func ${op}ResponseOf(r biz.${Op}Result) ${Op}Response {
	return ${Op}Response{OK: r.OK}
}
`;
  const inType = input ? `*${Op}Input` : '*struct{}';
  const inName = input ? 'in' : '_';
  const guards = admin
    ? `Security: middleware.AdminSecurity, Middlewares: huma.Middlewares{h.Guards.AdminAuth(api), middleware.RequirePermission(api, enum.${permission})},`
    : 'Security: middleware.MemberSecurity, Middlewares: huma.Middlewares{h.Guards.MemberAuth(api)},';
  const bizIn = [
    ...(admin ? [] : ['ViewerID: viewerID']),
    ...(mutation ? ['Name: in.Body.Name'] : withID ? ['ID: in.ID'] : []),
    ...(paged ? ['Page: in.Input'] : []),
  ].join(', ');
  const viewer = admin
    ? ''
    : `viewerID, err := httpx.MemberID(ctx)
		if err != nil {
			return nil, err
		}
		`;
  const method = mutation ? 'http.MethodPost' : 'http.MethodGet';
  const register = `func (h *Handler) register${Op}(api huma.API) {
	uc := biz.New${Op}(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "${name}", Method: ${method}, Path: "${path}",
		Summary: "TODO: ${sentence(bare)} (spec reference)", Tags: []string{"${tag}"},
		${guards}
	}, func(ctx context.Context, ${inName} ${inType}) (*httpx.Output[${Op}Response], error) {
		${viewer}res, err := uc.Run(ctx, biz.${Op}Input{${bizIn}})
		return httpx.Wrap(${op}ResponseOf(res), err)
	})
}
`;
  plan.createNew(
    httpRel,
    `package http\n\nimport (\n${imports.map((i) => (i ? `\t${i}` : '')).join('\n')}\n)\n\n${input ? `${input}\n` : ''}${response}\n${register}`,
  );
  plan.edit(routes, (text) =>
    insertAtMarker(text, 'operations', `h.register${Op}(api)`, {
      file: routes,
      present: (t) => t.includes(`h.register${Op}(api)`),
    }),
  );
  plan.next(
    `fill biz/${file}.go (its store interface, then storage/<table>.go) and the wire structs of transport/http/${file}.go (spec reference)`,
  );
  plan.next(
    'pnpm --filter api openapi   (then the clients: pnpm --filter web api:generate, pnpm --filter mobile api:generate)',
  );
}

// --------------------------------------------------------------------- job

/**
 * `api:job <module> <name> [--cron "<5-field spec>"]`: the job name (and schedule) in
 * `model/jobs.go`, its payload, the use case `biz/<name>.go` (`Enqueue<Name>` and `<Name>.Run`) and
 * the handler bound at the `// gen:jobs` marker of module.go (ENG-482..486).
 */
export function apiJob(plan, [m, name], flags) {
  existingModule(plan, m);
  assertName('job', name, KEBAB, 'send-digest');
  d8Module(plan, m);
  const cron = flags.cron;
  if (cron !== undefined && cron.trim().split(/\s+/).length !== 5)
    throw new GenError('--cron is a 5-field cron spec in UTC ("0 3 * * *")');
  const P = pascal(name);
  const v = camel(name);
  const jobsRel = `${moduleDir(m)}/model/jobs.go`;
  const bizRel = `${moduleDir(m)}/biz/${snake(name)}.go`;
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

  const doc = `runs Job${P}${cron ? ' on its schedule' : ''}. TODO: what it does (spec reference).`;
  const source = cron
    ? useCaseGo({
        P,
        doc,
        run: `// Run runs one tick.
func (u *${P}) Run(ctx context.Context) error {
	return nil
}
`,
      })
    : useCaseGo({
        P,
        doc,
        imports: ['"encoding/json"', '"api/component/queue"', `"api/module/${m}/model"`],
        types: `
// Enqueue${P} enqueues Job${P}; while one waits for the same id, another is not added.
func Enqueue${P}(ctx context.Context, jobs queue.Enqueuer, p model.${P}Job) error {
	raw, err := json.Marshal(p)
	if err != nil {
		return err
	}
	_, err = jobs.Enqueue(ctx, model.Job${P}, raw, queue.WithID(model.Job${P}+":"+p.ID))
	return err
}
`,
        run: `// Run runs one job.
func (u *${P}) Run(ctx context.Context, p model.${P}Job) error {
	return nil
}
`,
      });
  plan.createNew(bizRel, source);
  addToStore(plan, m, `${P}Store`);

  const moduleRel = `${moduleDir(m)}/module.go`;
  const handler = cron
    ? [
        `${v} := biz.New${P}(m.store, m.deps)`,
        `r.Register(model.Job${P}, func(ctx context.Context, _ queue.Job) error { return ${v}.Run(ctx) })`,
        `_ = r.Schedule(model.Schedule${P}, model.Cron${P}, model.Job${P}, nil)`,
      ]
    : [
        `${v} := biz.New${P}(m.store, m.deps)`,
        `r.Register(model.Job${P}, func(ctx context.Context, j queue.Job) error {`,
        `\tvar p model.${P}Job`,
        '\tif err := json.Unmarshal(j.Payload, &p); err != nil {',
        '\t\treturn queue.Permanent(err)',
        '\t}',
        `\treturn ${v}.Run(ctx, p)`,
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
      : `enqueue it from a use case: Enqueue${P}(ctx, u.d.Jobs, model.${P}Job{ID: …})`,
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
  const rel = `${dir}/jobs.go`;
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
 * `model/events.go` and their re-export in `port/events.go`. A use case publishes it with
 * `u.d.Events.Publish(ctx, model.Topic<Event>, model.<Event>Event{…})` inside its transaction
 * (component/events stores it in the outbox, ENG-91); there is no per-module publish helper
 * (ENG-350). `--listen <m>` adds the listener use case `On<Event>` to the biz of <m> and registers
 * it with `events.Listen` at the `// gen:jobs` marker: the job `<m>.on-<topic-kebab>` on the lane of
 * <m>, run once per event, at least once (ENG-474). Another module reads the topic and payload from
 * the publisher's port.
 */
export function apiEvent(plan, [m, name], flags) {
  existingModule(plan, m);
  assertName('event', name, CAMEL, 'created');
  const P = `${pascal(singular(m))}${pascal(name)}`;
  addTopic(plan, m, name, P);
  addPortTopic(plan, m, P);
  plan.next(
    `publish it inside the use case's transaction (u.store.InTx): u.d.Events.Publish(ctx, model.Topic${P}, model.${P}Event{ID: …})`,
  );

  if (!flags.listen) return;
  const l = existingModule(plan, flags.listen);
  d8Module(plan, l);
  const same = l === m;
  ensureLane(plan, l);
  const ref = same ? 'model' : `${m}port`;
  const onRel = `${moduleDir(l)}/biz/on_${snake(P)}.go`;
  plan.createNew(
    onRel,
    useCaseGo({
      P: `On${P}`,
      doc: `handles Topic${P} of the ${m} module. TODO: what it does (spec reference). It runs at least
// once per event, so it is idempotent; an error retries it (ENG-474).`,
      imports: [same ? `"api/module/${m}/model"` : `${m}port "api/module/${m}/port"`],
      run: `// Run handles one event.
func (u *On${P}) Run(ctx context.Context, e ${ref}.${P}Event) error {
	if e.ID == "" {
		return nil
	}
	return nil
}
`,
    }),
  );
  addToStore(plan, l, `On${P}Store`);
  const moduleRel = `${moduleDir(l)}/module.go`;
  plan.edit(moduleRel, (text) => {
    let out = insertAtMarker(
      text,
      'jobs',
      [`events.Listen(r, model.Lane, ${ref}.Topic${P}, biz.NewOn${P}(m.store, m.deps).Run)`],
      {
        file: moduleRel,
        present: (t) => t.includes(`${ref}.Topic${P}, biz.NewOn${P}(`),
      },
    );
    out = addGoImport(out, 'api/component/events');
    out = addGoImport(out, `api/module/${l}/model`);
    if (!same) out = addGoImport(out, `api/module/${m}/port`, `${m}port`);
    return out;
  });
  plan.next(
    `fill module/${l}/biz/on_${snake(P)}.go; the events relay enqueues it as ${l}.on-${kebab(m)}-${kebab(name)} where the workers run`,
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
