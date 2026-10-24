import type { Config } from 'jest';
// Jest loads this file as ESM, which needs the extension; tsc does not allow it without allowImportingTsExtensions.
// @ts-expect-error TS5097
import { baseConfig } from './jest.config.ts';

/**
 * E2E (ENG-450): real Postgres + Redis from `test/e2e/compose.yml`, needs Docker; not part of `verify`.
 * ESM-only packages (`jose`, `expo-server-sdk`, NestJS 12) load as ESM through `--experimental-vm-modules`
 * (the `test:e2e` script), so nothing in node_modules is compiled.
 */
const config: Config = {
  ...baseConfig,
  testMatch: ['<rootDir>/test/e2e/**/*.e2e-spec.ts'],
  testTimeout: 60000,
  maxWorkers: 1,
  globalSetup: '<rootDir>/test/e2e/global-setup.ts',
  globalTeardown: '<rootDir>/test/e2e/global-teardown.ts',
  setupFiles: ['<rootDir>/test/e2e/env.ts'],
  forceExit: true,
};

export default config;
