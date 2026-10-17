import type { Config } from 'jest';
// Jest loads this file as ESM, which needs the extension; tsc does not allow it without allowImportingTsExtensions.
// @ts-expect-error TS5097
import { baseConfig } from './jest.config.ts';

// Compiled to CJS by ts-jest: `jose` and `expo-server-sdk` ship ESM only, and `@react-email/render` loads
// `react-dom/server` with a dynamic import() that jest's vm refuses (it becomes a require()).
const COMPILED_DEPS = ['jose', 'expo-server-sdk', '@react-email/render'];
const pnpmDir = (name: string) => name.replace('/', '\\+');

/** E2E (ENG-450): real Postgres + Redis from `test/e2e/compose.yml`, needs Docker; not part of `verify`. */
const config: Config = {
  ...baseConfig,
  testMatch: ['<rootDir>/test/e2e/**/*.e2e-spec.ts'],
  transform: { '^.+\\.[mc]?[tj]s$': ['ts-jest', { diagnostics: false, tsconfig: { allowJs: true } }] },
  transformIgnorePatterns: [
    `/node_modules/(?!\\.pnpm/(?:${COMPILED_DEPS.map(pnpmDir).join('|')})@|(?:${COMPILED_DEPS.join('|')})/)`,
  ],
  testTimeout: 60000,
  maxWorkers: 1,
  globalSetup: '<rootDir>/test/e2e/global-setup.ts',
  globalTeardown: '<rootDir>/test/e2e/global-teardown.ts',
  setupFiles: ['<rootDir>/test/e2e/env.ts'],
  forceExit: true,
};

export default config;
