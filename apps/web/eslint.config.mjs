import { config } from '@repo/eslint-config/base';

/**
 * Lints the TypeScript surface of the Nuxt app: composables, stores, utils,
 * config, middleware, plugins.
 *
 * `.vue` single-file components are deliberately excluded — linting them needs
 * `eslint-plugin-vue` + `vue-eslint-parser`, which the workspace's shared
 * config does not carry yet. Until that rollout happens, `check-types` (vue-tsc)
 * is the gate that covers component code.
 */
export default [
  ...config,
  {
    // Browser + Nuxt-runtime globals the base (node-oriented) config lacks.
    languageOptions: {
      globals: {
        console: 'readonly',
        window: 'readonly',
        document: 'readonly',
        navigator: 'readonly',
        localStorage: 'readonly',
        sessionStorage: 'readonly',
        fetch: 'readonly',
        URL: 'readonly',
        URLSearchParams: 'readonly',
        AbortController: 'readonly',
        setTimeout: 'readonly',
        clearTimeout: 'readonly',
        setInterval: 'readonly',
        clearInterval: 'readonly',
        requestAnimationFrame: 'readonly',
        IntersectionObserver: 'readonly',
        ResizeObserver: 'readonly',
        process: 'readonly',
      },
    },
  },
  {
    ignores: [
      '**/*.vue',
      '.nuxt/**',
      '.output/**',
      'graphql/__generated__/**',
      'node_modules/**',
    ],
  },
];
