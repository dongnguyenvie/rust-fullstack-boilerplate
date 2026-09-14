import { defineConfig } from 'tsup';

/**
 * CJS+ESM build so `apps/api` (CommonJS, `moduleResolution: Node10`, no
 * `jsx` setting) can `require('@repo/email')` without pulling TSX source into
 * its own build root. `packages/email` stays ESM/TSX source for the preview
 * server and the `react-email` CLI — only the compiled `dist/` is a public
 * contract.
 *
 * React and the render/components packages are external: they must resolve
 * to the consumer's own copy (peer-style), not be bundled twice.
 */
export default defineConfig({
  entry: ['src/index.ts'],
  format: ['cjs', 'esm'],
  dts: true,
  outDir: 'dist',
  clean: true,
  target: 'node20',
  external: ['react', 'react-dom', '@react-email/components', '@react-email/render'],
});
