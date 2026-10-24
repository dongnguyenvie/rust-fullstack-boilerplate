/**
 * Idempotent text edits for registries, barrels, modules and config (ENG-511). Each helper returns
 * the text unchanged when the entry is already there, so running a generator twice adds nothing.
 * They work on the repo's own Prettier-formatted code; `Plan.commit()` reformats what they touch.
 */
import { GenError } from './names.mjs';

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Index of the bracket closing the one at `open`, skipping strings, template literals and comments. */
export function matching(text, open) {
  const pairs = { '{': '}', '[': ']', '(': ')' };
  const stack = [];
  for (let i = open; i < text.length; i++) {
    const c = text[i];
    if (c === '/' && text[i + 1] === '/')
      i = text.indexOf('\n', i) === -1 ? text.length : text.indexOf('\n', i);
    else if (c === '/' && text[i + 1] === '*') i = text.indexOf('*/', i + 2) + 1;
    else if (c === "'" || c === '"' || c === '`') {
      for (i++; i < text.length && text[i] !== c; i++) if (text[i] === '\\') i++;
    } else if (pairs[c]) stack.push(pairs[c]);
    else if (c === '}' || c === ']' || c === ')') {
      if (stack.pop() !== c) throw new GenError(`unbalanced "${c}" at offset ${i}`);
      if (!stack.length) return i;
    }
  }
  throw new GenError('unclosed bracket');
}

const importRe = (from, type) =>
  new RegExp(`^import\\s+${type ? 'type\\s+' : ''}\\{([^}]*)\\}\\s+from\\s+'${esc(from)}';?[ \\t]*$`, 'm');

/**
 * Adds named imports (`'Foo'`, `'type Bar'`) from `from`: merged into an existing `import { … }` /
 * `import type { … }` of the same module, else a new line after the last import (or after the last
 * import matching `after`). A list of only types becomes `import type { … }`.
 */
export function addImport(text, from, names, { after } = {}) {
  const list = [].concat(names);
  const bare = (s) => s.replace(/^type\s+/, '');
  const onlyTypes = list.every((n) => n.startsWith('type '));
  const value = text.match(importRe(from, false));
  const types = text.match(importRe(from, true));
  const have = [value, types].flatMap((m) =>
    m
      ? m[1]
          .split(',')
          .map((s) => bare(s.trim()))
          .filter(Boolean)
      : [],
  );
  const missing = list.filter((n) => !have.includes(bare(n)));
  if (!missing.length) return text;
  const merge = (m, add, prefix) => {
    const current = m[1]
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    return text.replace(m[0], `import ${prefix}{ ${[...current, ...add].join(', ')} } from '${from}';`);
  };
  if (onlyTypes && types) return merge(types, missing.map(bare), 'type ');
  if (value) return merge(value, missing, '');
  const line = onlyTypes
    ? `import type { ${missing.map(bare).join(', ')} } from '${from}';`
    : `import { ${missing.join(', ')} } from '${from}';`;
  const imports = [
    ...text.matchAll(/^import\s[\s\S]*?from\s+'([^']+)';?[ \t]*$|^import\s+'[^']+';?[ \t]*$/gm),
  ];
  if (!imports.length) return `${line}\n${text}`;
  const anchor = (after && imports.filter((m) => after.test(m[1] ?? '')).at(-1)) || imports.at(-1);
  const at = anchor.index + anchor[0].length;
  return `${text.slice(0, at)}\n${line}${text.slice(at)}`;
}

/** True when `name` appears as a whole identifier in `text`. */
export const hasWord = (text, name) => new RegExp(`(^|[^\\w$])${esc(name)}([^\\w$]|$)`).test(text);

/**
 * Adds `entry` to the array literal of `prop` inside the first `@Module({ … })`; creates the
 * property when the decorator has none. `key` decides whether the entry is already there.
 */
export function addToModuleArray(text, prop, entry, key = entry) {
  const start = text.indexOf('@Module(');
  if (start < 0) throw new GenError('no @Module( decorator');
  const objOpen = text.indexOf('{', start);
  const objClose = matching(text, objOpen);
  const body = text.slice(objOpen, objClose);
  const propMatch = body.match(new RegExp(`(^|[\\s,{])${prop}\\s*:\\s*\\[`));
  if (!propMatch) {
    const insert = `\n  ${prop}: [${entry}],`;
    return text.slice(0, objOpen + 1) + insert + text.slice(objOpen + 1);
  }
  const arrOpen = objOpen + propMatch.index + propMatch[0].length - 1;
  const arrClose = matching(text, arrOpen);
  const inner = text.slice(arrOpen + 1, arrClose);
  if (hasWord(inner, key)) return text;
  const trimmed = inner.replace(/\s+$/, '');
  const sep = !trimmed.trim() ? '' : trimmed.endsWith(',') ? ' ' : ', ';
  return text.slice(0, arrOpen + 1) + trimmed + sep + entry + text.slice(arrOpen + 1 + inner.length);
}

/**
 * Inserts `line` before the closing bracket of the block that starts at the first match of
 * `openRe` (which must end on the opening `{` / `[`). `present(blockText)` skips the insert.
 */
export function insertInBlock(text, openRe, line, present) {
  const m = text.match(openRe);
  if (!m) throw new GenError(`block ${openRe} not found`);
  const open = m.index + m[0].length - 1;
  const close = matching(text, open);
  const block = text.slice(open, close + 1);
  if (present?.(block)) return text;
  const lineStart = text.lastIndexOf('\n', close) + 1;
  const closingIndent = text.slice(lineStart, close).match(/^\s*$/) ? text.slice(lineStart, close) : null;
  if (closingIndent === null) {
    // `{ a, b }` on one line.
    const inner = text
      .slice(open + 1, close)
      .trim()
      .replace(/,$/, '');
    return `${text.slice(0, open + 1)} ${inner ? `${inner}, ` : ''}${line.trim().replace(/,$/, '')} ${text.slice(close)}`;
  }
  const before = text.slice(0, lineStart).replace(/([^,{[\s])(\s*)$/, '$1,$2');
  return `${before}${closingIndent}  ${line.trim()}\n${text.slice(lineStart)}`;
}

/** Appends `line` (plus a newline) unless the file already holds it verbatim. */
export function appendLine(text, line) {
  if (text.split('\n').some((l) => l.trim() === line.trim())) return text;
  return `${text.replace(/\s*$/, '')}${text.trim() ? '\n' : ''}${line}\n`;
}

/** Sets `a.b.c` in a parsed JSON object; returns 'exists', an error string, or null when set. */
export function setNested(obj, key, value) {
  const parts = key.split('.');
  let node = obj;
  for (const p of parts.slice(0, -1)) {
    if (node[p] === undefined) node[p] = {};
    if (typeof node[p] !== 'object') return `"${p}" in ${key} is already a string`;
    node = node[p];
  }
  const last = parts.at(-1);
  if (node[last] !== undefined) return 'exists';
  node[last] = value;
  return null;
}

/** Adds keys to a canonical 2-space JSON locale file; warns instead of reformatting a hand-edited one. */
export function addJsonKeys(plan, rel, entries) {
  if (!plan.exists(rel))
    return plan.warn(`${rel} not found: add ${Object.keys(entries).join(', ')} yourself`);
  plan.edit(rel, (text) => {
    const json = JSON.parse(text);
    if (JSON.stringify(json, null, 2) + '\n' !== text) {
      plan.warn(`${rel} is not canonical 2-space JSON, left alone: add ${JSON.stringify(entries)}`);
      return text;
    }
    for (const [key, value] of Object.entries(entries)) {
      const problem = setNested(json, key, value);
      if (problem === 'exists') plan.warn(`${rel} already has "${key}", kept`);
      else if (problem) plan.warn(`${rel}: ${problem}; add "${key}" yourself`);
    }
    return JSON.stringify(json, null, 2) + '\n';
  });
}

/** VI placeholder next to an EN default, so the parity gates pass and a translator can find it. */
export const viPlaceholder = (en) => `${en} (cần dịch)`;

/**
 * Adds `private readonly <field>: <type>` to the constructor of `export class <cls>`, creating the
 * constructor (with `super()` for a subclass) when there is none. Kept when `<type>` is injected.
 * `modifier: ''` adds a plain parameter (a processor's handlers, ENG-485).
 */
export function addConstructorParam(text, cls, field, type, { modifier = 'private readonly ' } = {}) {
  const m = text.match(new RegExp(`export class ${cls}\\b([^{]*)\\{`));
  if (!m) throw new GenError(`class ${cls} not found`);
  const open = m.index + m[0].length - 1;
  const close = matching(text, open);
  const body = text.slice(open, close);
  const param = `${modifier}${field}: ${type}`;
  const at = body.search(/\bconstructor\s*\(/);
  if (at < 0) {
    const ctor = /\bextends\b/.test(m[1])
      ? `\n  constructor(${param}) {\n    super();\n  }\n`
      : `\n  constructor(${param}) {}\n`;
    return text.slice(0, open + 1) + ctor + text.slice(open + 1);
  }
  const pOpen = open + body.indexOf('(', at);
  const pClose = matching(text, pOpen);
  const inner = text.slice(pOpen + 1, pClose);
  if (new RegExp(`:\\s*${esc(type)}\\b`).test(inner)) return text;
  const trimmed = inner.replace(/\s+$/, '');
  const sep = !trimmed.trim() ? '' : trimmed.endsWith(',') ? ' ' : ', ';
  return text.slice(0, pOpen + 1) + trimmed + sep + param + text.slice(pClose);
}
