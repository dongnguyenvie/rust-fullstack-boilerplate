import type { Config } from 'jest';
import { baseConfig } from './jest.config';

const config: Config = {
  ...baseConfig,
  testMatch: ['<rootDir>/test/e2e/**/*.e2e-spec.ts'],
  testTimeout: 30000,
};

export default config;
