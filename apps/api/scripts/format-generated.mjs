// Formats src/@generated-dto with the repo's prettier so `prisma generate` output is stable
// (the generator's own whitespace varies between runs). Skips quietly when prettier is not installed yet.
// It also unwraps prisma-nestjs-graphql's `Identity<T>` relation wrapper (from `identity-type`, `= T`):
// the API compiles to CJS so it serves no purpose, and it collides with the `Identity` model.
import { createRequire } from 'node:module';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const apiDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const root = resolve(apiDir, '../..');
const outDir = join(apiDir, 'src/@generated-dto');

let prettier;
try {
  prettier = createRequire(join(root, 'package.json'))('prettier');
} catch {
  console.warn('format-generated: prettier not found, skipping');
  process.exit(0);
}

const files = readdirSync(outDir, { recursive: true }).filter((f) => f.endsWith('.ts'));
const config = (await prettier.resolveConfig(join(root, '.prettierrc.mjs'))) ?? {};
let changed = 0;
for (const file of files) {
  const path = join(outDir, file);
  const source = readFileSync(path, 'utf8');
  const unwrapped = source
    .replace(/^import type \{ Identity \} from 'identity-type';\n/m, '')
    .replace(/\bIdentity<(\w+)>/g, '$1');
  const formatted = await prettier.format(unwrapped, { ...config, filepath: path });
  if (formatted !== source) {
    writeFileSync(path, formatted);
    changed++;
  }
}
console.log(`format-generated: ${files.length} files, ${changed} rewritten`);
