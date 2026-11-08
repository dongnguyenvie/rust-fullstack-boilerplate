#!/usr/bin/env node
// Contract check (ENG-480, ENG-574; RB-1 Design "Contract"; RB-1.17). The Go API is the contract
// source during the port: every operation the Rust API serves must equal the Go one in method,
// path, operationId, tag, parameters, request body and the 2xx and problem responses. Reads the two
// generated files (apps/api/openapi.yaml and apps/rust-api/openapi.yaml, both from `pnpm generate`).
// A Go operation Rust does not serve yet is counted, not failed: the port is incremental.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..');
const goFile = join(root, 'apps/api/openapi.yaml');
const rustFile = join(root, 'apps/rust-api/openapi.yaml');
const METHODS = ['get', 'put', 'post', 'delete', 'patch', 'head', 'options'];
const PROBLEM = 'application/problem+json';
// Documentation only: never part of the contract.
const IGNORED = new Set(['description', 'title', 'example', 'examples', 'summary', 'deprecated']);

function load(file) {
  if (!existsSync(file)) {
    console.error(`check:rust-contract: ${file} is missing; run pnpm generate`);
    process.exit(1);
  }
  return parse(readFileSync(file, 'utf8'));
}

// A schema as data both generators agree on: refs by name, nullable folded, docs and the huma-only
// `$schema` property and `additionalProperties: false` dropped.
function norm(s) {
  if (Array.isArray(s)) return s.map(norm);
  if (s === null || typeof s !== 'object') return s;
  const out = {};
  for (const k of Object.keys(s).sort()) {
    if (IGNORED.has(k)) continue;
    let v = s[k];
    if (k === 'additionalProperties' && v === false) continue;
    // utoipa adds `propertyNames: {type: string}` to a map; JSON keys are strings anyway.
    if (k === 'propertyNames') continue;
    if (k === 'properties') {
      v = Object.fromEntries(
        Object.entries(v)
          .filter(([n]) => n !== '$schema')
          .sort(([a], [b]) => (a < b ? -1 : 1))
          .map(([n, p]) => [n, norm(p)]),
      );
    } else if (k === 'required' || k === 'enum') {
      v = [...v].sort();
    } else if (k === 'type' && v === '') {
      // huma writes `type: ""` for a free-form `any` field: no type at all.
      continue;
    } else if (k === 'type' && Array.isArray(v)) {
      // `""` is huma's spelling of "any type" (see above), dropped like it.
      const t = v.filter((x) => x !== 'null' && x !== '');
      if (t.length !== v.length) out.nullable = true;
      if (!t.length) continue;
      v = t.length === 1 ? t[0] : t.sort();
    } else if (k === 'nullable') {
      if (v) out.nullable = true;
      continue;
    } else {
      v = norm(v);
    }
    out[k] = v;
  }
  // `oneOf: [X, {type: null}]` is a nullable X.
  for (const key of ['oneOf', 'anyOf']) {
    if (Array.isArray(out[key])) {
      const rest = out[key].filter((x) => !(x && x.type === 'null' && Object.keys(x).length === 1));
      if (rest.length !== out[key].length) {
        out.nullable = true;
        if (rest.length === 1) {
          delete out[key];
          Object.assign(out, rest[0]);
        } else out[key] = rest;
      }
    }
  }
  // An untyped schema already admits null, so `nullable` on it says nothing (huma writes it, utoipa
  // cannot).
  if (out.nullable && !['type', '$ref', 'oneOf', 'anyOf', 'allOf', 'enum'].some((k) => k in out)) {
    delete out.nullable;
  }
  return out;
}

function refNames(x, acc = new Set()) {
  if (Array.isArray(x)) x.forEach((i) => refNames(i, acc));
  else if (x && typeof x === 'object') {
    for (const [k, v] of Object.entries(x)) {
      if (k === '$ref' && typeof v === 'string') acc.add(v.replace('#/components/schemas/', ''));
      else refNames(v, acc);
    }
  }
  return acc;
}

const json = (x) => JSON.stringify(x, null, 1);

function responses(op) {
  const ok = {};
  let problem;
  for (const [code, r] of Object.entries(op.responses ?? {})) {
    const content = r.content ?? {};
    if (/^2/.test(code)) {
      ok[code] = Object.fromEntries(Object.entries(content).map(([ct, c]) => [ct, norm(c.schema)]));
      if (!Object.keys(content).length) ok[code] = {};
    } else if (content[PROBLEM]) {
      problem ??= norm(content[PROBLEM].schema);
    }
  }
  return { ok, problem };
}

function view(op) {
  const params = {};
  for (const p of op.parameters ?? []) {
    params[`${p.in}:${p.name}`] = { required: !!p.required, schema: norm(p.schema) };
  }
  const body = op.requestBody?.content
    ? Object.fromEntries(Object.entries(op.requestBody.content).map(([ct, c]) => [ct, norm(c.schema)]))
    : undefined;
  return {
    operationId: op.operationId,
    tags: [...(op.tags ?? [])].sort(),
    params,
    body,
    bodyRequired: op.requestBody ? !!op.requestBody.required : undefined,
    ...responses(op),
  };
}

function operations(doc) {
  const out = new Map();
  for (const [path, item] of Object.entries(doc.paths ?? {})) {
    for (const m of METHODS) if (item[m]) out.set(`${m.toUpperCase()} ${path}`, item[m]);
  }
  return out;
}

const go = load(goFile);
const rust = load(rustFile);
const goOps = operations(go);
const rustOps = operations(rust);
const failures = [];
const used = new Set();

for (const [key, rop] of rustOps) {
  const gop = goOps.get(key);
  if (!gop) {
    failures.push(`${key}: not an operation of the Go API (apps/api/openapi.yaml)`);
    continue;
  }
  const g = view(gop);
  const r = view(rop);
  for (const field of Object.keys(g)) {
    if (json(g[field]) !== json(r[field])) {
      failures.push(
        `${key}: ${field} differs\n  Go:   ${json(g[field]).replace(/\s+/g, ' ')}\n  Rust: ${json(r[field]).replace(/\s+/g, ' ')}`,
      );
    }
  }
  refNames([gop, rop]).forEach((n) => used.add(n));
}

// Every schema an operation reaches, followed through its refs, must be the same on both sides.
const queue = [...used];
const seen = new Set();
while (queue.length) {
  const n = queue.pop();
  if (seen.has(n)) continue;
  seen.add(n);
  const gs = go.components?.schemas?.[n];
  const rs = rust.components?.schemas?.[n];
  if (!gs || !rs) {
    failures.push(`schema ${n}: missing in ${!gs ? 'Go' : 'Rust'} components`);
    continue;
  }
  if (json(norm(gs)) !== json(norm(rs))) {
    failures.push(
      `schema ${n} differs\n  Go:   ${json(norm(gs)).replace(/\s+/g, ' ')}\n  Rust: ${json(norm(rs)).replace(/\s+/g, ' ')}`,
    );
  }
  refNames([gs, rs]).forEach((x) => queue.push(x));
}

if (failures.length) {
  console.error(`check:rust-contract: ${failures.length} difference(s) from the Go contract`);
  for (const f of failures) console.error(`- ${f}`);
  process.exit(1);
}
const pending = [...goOps.keys()].filter((k) => !rustOps.has(k)).length;
console.log(
  `check:rust-contract: ${rustOps.size} Rust operation(s) match the Go contract (${pending} Go operation(s) not ported yet)`,
);
