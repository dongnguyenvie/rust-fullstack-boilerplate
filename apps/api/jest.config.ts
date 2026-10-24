import type { Config } from 'jest';

/**
 * Unit specs live next to the file as `<name>.spec.ts` (ENG-440). E2E: `jest.e2e.config.ts`.
 * NestJS 12 ships ESM only: the `test*` scripts start jest with `--experimental-vm-modules`, which lets it
 * `require()` ESM packages (Node 24.9+). Plain `npx jest` fails with "Must use import to load ES Module".
 */
export const baseConfig = {
  rootDir: '.',
  testEnvironment: 'node',
  moduleFileExtensions: ['ts', 'js', 'json'],
  transform: {
    '^.+\\.ts$': ['ts-jest', { diagnostics: false }],
  },
  moduleNameMapper: {
    '^@core/(.*)$': '<rootDir>/src/modules/@core/$1',
    '^@jobs/(.*)$': '<rootDir>/src/modules/@jobs/$1',
    '^@shared/(.*)$': '<rootDir>/src/modules/@shared/$1',
    '^@modules/(.*)$': '<rootDir>/src/modules/$1',
    '^@generated-dto/(.*)$': '<rootDir>/src/@generated-dto/$1',
    '^@test/(.*)$': '<rootDir>/test/$1',
  },
  // `nest start` leaves a build in dist/ (`dev:worker` in dist-worker/) whose copies would collide with src/ in jest's module map.
  modulePathIgnorePatterns: ['<rootDir>/dist/', '<rootDir>/dist-worker/'],
  clearMocks: true,
  watchman: false,
} satisfies Config;

const config: Config = {
  ...baseConfig,
  testMatch: ['<rootDir>/src/**/*.spec.ts'],
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/**/*.spec.ts',
    '!src/@generated-dto/**',
    '!src/modules/@core/prisma/generated/**',
  ],
  coverageDirectory: 'coverage',
};

export default config;
