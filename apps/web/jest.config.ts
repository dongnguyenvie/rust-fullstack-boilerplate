import type { Config } from 'jest';
import { config as baseConfig } from '@repo/jest-config/base';

/**
 * Plain-TypeScript unit tests only — no Vue SFC transform.
 *
 * Rather than drag a whole SFC pipeline (vue-jest, Nuxt
 * auto-imports, a jsdom component harness) into the repo to reach logic that
 * did not need to be in a component, the logic moves out to a `.ts` module and
 * this runs against that. Testing rendered components is a separate decision
 * with a much larger footprint; nothing here forecloses it.
 */
export default {
  ...baseConfig,
  rootDir: '.',
  testRegex: '.*\\.spec\\.ts$',
  transform: { '^.+\\.(t|j)s$': ['ts-jest', { tsconfig: { verbatimModuleSyntax: false } }] },
  // `~/` is Nuxt's alias for the app root. Resolved here by hand because this
  // config deliberately does not load the Nuxt build pipeline.
  moduleNameMapper: { '^~/(.*)$': '<rootDir>/$1' },
  testPathIgnorePatterns: ['/node_modules/', '/.nuxt/', '/.output/'],
  collectCoverageFrom: ['modules/**/*.ts', 'stores/**/*.ts', 'utils/**/*.ts'],
  testEnvironment: 'node',
} as const satisfies Config;
