import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-05-15',

  devtools: { enabled: true },

  app: {
    // Named rather than the default `page`: only the member-facing scopes
    // (.theme-public, .theme-app) define the matching CSS, so admin routes
    // carry the name but no transition and the console swaps pages instantly.
    pageTransition: { name: 'hf-page', mode: 'out-in' },

    head: {
      title: 'Heart Flint',
      link: [{ rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }],
    },
  },

  // SPA mode — the app and the admin console are auth-gated, and the public
  // pages are few enough not to need SSR yet.
  ssr: false,

  vite: {
    plugins: [tailwindcss()],
    build: {
      // AG Grid community core minifies to ~670 kB even with only the modules
      // this app registers (see utils/ag-grid.ts) — isolated in its own chunk
      // below, loaded only by admin grid pages and cached independently.
      chunkSizeWarningLimit: 700,
      rollupOptions: {
        // Third-party dists (@vueuse/core) carry misplaced /* #__PURE__ */
        // annotations; Rollup warns, then strips them. Filtered only for
        // node_modules so a real annotation mistake in our own source surfaces.
        onwarn(warning, defaultHandler) {
          if (warning.code === 'INVALID_ANNOTATION' && warning.id?.includes('node_modules')) return;
          defaultHandler(warning);
        },
        output: {
          manualChunks: {
            'ag-grid': ['ag-grid-community', 'ag-grid-vue3'],
            graphql: ['graphql'],
            lucide: ['lucide-vue-next'],
          },
        },
      },
    },
  },

  devServer: {
    port: 3001,
  },

  modules: ['@pinia/nuxt', 'shadcn-nuxt', '@nuxtjs/color-mode', '@nuxtjs/i18n'],

  // Dark mode: toggles the `.dark` class on <html>; preference persists in
  // localStorage ('nuxt-color-mode'). Tokens in assets/css/main.css react to it.
  colorMode: {
    classSuffix: '',
    preference: 'light',
    fallback: 'light',
  },

  // EN and VI from day one, EN by default. `no_prefix` keeps one URL per page
  // (/app/discover, not /vi/app/discover). No browser detection (APP-2): the
  // first visit is English, and a choice made in the language switcher is
  // kept in the `hf_locale` cookie (composables/use-locale-preference.ts).
  i18n: {
    defaultLocale: 'en',
    strategy: 'no_prefix',
    langDir: 'locales',
    locales: [
      { code: 'en', language: 'en-US', name: 'English', file: 'en.json' },
      { code: 'vi', language: 'vi-VN', name: 'Tiếng Việt', file: 'vi.json' },
    ],
    detectBrowserLanguage: false,
  },

  shadcn: {
    prefix: '',
    componentDir: './components/ui',
  },

  css: ['~/assets/css/main.css'],

  // Feature modules register their components here as they land
  // (e.g. `{ path: '~/modules/discover/components', prefix: 'Discover' }`).
  components: [{ path: '~/components' }],

  imports: {
    dirs: ['composables', 'modules/*/composables', 'stores/*'],
  },

  runtimeConfig: {
    public: {
      apiEndpoint: '', // NUXT_PUBLIC_API_ENDPOINT
      useSsl: 'false', // NUXT_PUBLIC_USE_SSL
      appName: 'Heart Flint',
      // Absolute origin, used for canonical URLs and the robots sitemap line.
      siteUrl: '', // NUXT_PUBLIC_SITE_URL
      // Anything other than 'production' closes the site to crawlers, so a
      // preview deployment cannot compete with the real one.
      siteEnv: 'development', // NUXT_PUBLIC_SITE_ENV
    },
  },

  // Alias @repo/core to source TS (dist is CJS, Vite needs ESM)
  alias: {
    '@repo/core': fileURLToPath(new URL('../../packages/core/src/index.ts', import.meta.url)),
  },

  typescript: {
    strict: true,
    // jest.config.ts imports @repo/jest-config's built dist, which only exists
    // after a package build; the typecheck gate must not depend on one.
    // Paths are relative to .nuxt/.
    tsConfig: { exclude: ['../jest.config.ts'] },
  },
});
