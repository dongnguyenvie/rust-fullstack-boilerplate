import type { Config } from 'jest';
import { config as baseConfig } from './base';

// A Node (ts-jest) preset. No app uses it since the API moved to Go (HF-2); it stays for a fork that
// adds a Node service.
export const nestConfig = {
  ...baseConfig,
  rootDir: 'src',
  testRegex: '.*\\.spec\\.ts$',
  transform: {
    '^.+\\.(t|j)s$': 'ts-jest',
  },
  collectCoverageFrom: ['**/*.(t|j)s'],
  coverageDirectory: '../coverage',
  testEnvironment: 'node',
} as const satisfies Config;
