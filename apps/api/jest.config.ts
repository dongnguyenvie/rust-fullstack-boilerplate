import type { Config } from 'jest';

/** Unit specs live next to the file as `<name>.spec.ts` (ENG-440). E2E: `jest.e2e.config.ts`. */
export const baseConfig = {
  rootDir: '.',
  testEnvironment: 'node',
  moduleFileExtensions: ['ts', 'js', 'json'],
  transform: {
    '^.+\\.ts$': ['ts-jest', { diagnostics: false }],
  },
  moduleNameMapper: {
    '^@core/(.*)$': '<rootDir>/src/modules/@core/$1',
    '^@queue/(.*)$': '<rootDir>/src/modules/@queue/$1',
    '^@shared/(.*)$': '<rootDir>/src/modules/@shared/$1',
    '^@modules/(.*)$': '<rootDir>/src/modules/$1',
    '^@generated-dto/(.*)$': '<rootDir>/src/@generated-dto/$1',
    '^@test/(.*)$': '<rootDir>/test/$1',
  },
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
