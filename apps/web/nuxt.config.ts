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

  // Public pages are server-rendered (WEB-10: SEO, works with JS off). Every
  // page that needs a session, which only exists in the browser, stays SPA via
  // a glob route rule and has `false` under `i18n.pages` (WEB-12i).
  ssr: true,

  routeRules: {
    '/app/**': { ssr: false },
    '/admin/**': { ssr: false },
    '/sign-in/**': { ssr: false },
    '/onboarding/**': { ssr: false },
    '/appeal': { ssr: false },
    '/maintenance': { ssr: false },
    '/design-system': { ssr: false },
    // Legal text changes rarely; a short shared cache keeps the API out of the
    // crawl path while a new version still shows within minutes.
    '/terms': { swr: 300 },
    '/vi/terms': { swr: 300 },
    '/privacy': { swr: 300 },
    '/vi/privacy': { swr: 300 },
    '/community-guidelines': { swr: 300 },
    '/vi/community-guidelines': { swr: 300 },
  },

  vite: {
    plugins: [tailwindcss()],
    build: {
      // AG Grid community core minifies to ~670 kB even with only the modules
      // this app registers (see app/features/admin/ag-grid.ts) — isolated in its own chunk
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
          // Vite 8 (Rolldown) only takes the function form.
          manualChunks(id: string) {
            if (/node_modules\/(ag-grid-community|ag-grid-vue3)\//.test(id)) return 'ag-grid';
            if (/node_modules\/graphql\//.test(id)) return 'graphql';
            if (/node_modules\/lucide-vue-next\//.test(id)) return 'lucide';
          },
        },
      },
    },
  },

  devServer: {
    port: 3001,
  },

  modules: ['@pinia/nuxt', 'shadcn-nuxt', '@nuxtjs/color-mode', '@nuxtjs/i18n', '@sentry/nuxt/module'],

  // ENG-3 / ENG-6: hidden source maps are generated for the client and, when
  // SENTRY_AUTH_TOKEN is set (CI release step only), uploaded then deleted from
  // the output so they are never served. Without a token nothing is uploaded.
  sourcemap: { client: 'hidden' },
  sentry: {
    org: process.env.SENTRY_ORG,
    project: process.env.SENTRY_PROJECT || 'heart-flint-web',
    authToken: process.env.SENTRY_AUTH_TOKEN,
    sourcemaps: { filesToDeleteAfterUpload: ['.output/**/*.map', '.nuxt/dist/**/*.map'] },
  },

  // Dark mode: toggles the `.dark` class on <html>; preference persists in
  // localStorage ('nuxt-color-mode'). Tokens in app/assets/css/main.css react to it.
  colorMode: {
    classSuffix: '',
    preference: 'light',
    fallback: 'light',
  },

  // EN and VI from day one, EN by default. Public pages use `/` for English
  // and `/vi/...` for Vietnamese (WEB-12); the member app, admin console and
  // sign-in stay unprefixed (`pages` below) and follow the saved choice.
  // No browser detection (APP-2): the first visit is English, and a choice
  // made in the language switcher is kept in the `hf_locale` cookie
  // (app/shared/composables/use-locale-preference.ts).
  i18n: {
    defaultLocale: 'en',
    strategy: 'prefix_except_default',
    customRoutes: 'config',
    pages: {
      'sign-in/index': false,
      'sign-in/restore': false,
      'sign-in/consent': false,
      'onboarding/index': false,
      appeal: false,
      maintenance: false,
      'design-system': false,
      'app/index': false,
      'app/discover': false,
      'app/likes': false,
      'app/top-picks': false,
      'app/explore/index': false,
      'app/explore/[theme]': false,
      'app/profile/index': false,
      'app/profile/preview': false,
      'app/settings/index': false,
      'app/settings/subscription': false,
      'app/invite': false,
      'app/settings/data': false,
      'app/matches/index': false,
      'app/matches/[id]': false,
      'app/chats/index': false,
      'app/chats/[id]': false,
      'app/safety': false,
      'admin/index': false,
      'admin/sign-in': false,
      'admin/account': false,
      'admin/admins': false,
      'admin/audit': false,
      'admin/metrics': false,
      'admin/campaigns/index': false,
      'admin/campaigns/[id]': false,
      'admin/promo-codes': false,
      'admin/ban-list': false,
      'admin/settings': false,
      'admin/legal': false,
      'admin/flags': false,
      'admin/photos': false,
      'admin/verifications': false,
      'admin/appeals': false,
      'admin/support': false,
      'admin/reports/index': false,
      'admin/reports/[id]': false,
      'admin/users/index': false,
      'admin/users/[id]': false,
    },
    langDir: 'locales',
    locales: [
      { code: 'en', language: 'en-US', name: 'English', file: 'en.json' },
      { code: 'vi', language: 'vi-VN', name: 'Tiếng Việt', file: 'vi.json' },
    ],
    detectBrowserLanguage: false,
  },

  shadcn: {
    prefix: '',
    componentDir: './app/shared/ui',
  },

  css: ['~/assets/css/main.css'],

  // Feature modules register their components here as they land
  // (e.g. `{ path: '~/features/discover/components', prefix: 'Discover' }`).
  components: [
    { path: '~/shared/components', prefix: 'Shared' },
    { path: '~/shared/layout', prefix: 'Layout' },
    { path: '~/shared/design-system', prefix: 'DesignSystem' },
    { path: '~/features/marketing/components', prefix: 'Marketing' },
    { path: '~/features/legal/components', prefix: 'Legal' },
    { path: '~/features/support/components', prefix: 'Support' },
    { path: '~/features/auth/components', prefix: 'Auth' },
    { path: '~/features/onboarding/components', prefix: 'Onboarding' },
    { path: '~/features/photos/components', prefix: 'Photos' },
    { path: '~/features/profile/components', prefix: 'Profile' },
    { path: '~/features/profile-card/components', prefix: 'ProfileCard' },
    { path: '~/features/discover/components', prefix: 'Discover' },
    { path: '~/features/settings/components', prefix: 'Settings' },
    { path: '~/features/matches/components', prefix: 'Matches' },
    { path: '~/features/chat/components', prefix: 'Chat' },
    { path: '~/features/calls/components', prefix: 'Calls' },
    { path: '~/features/subscriptions/components', prefix: 'Subscriptions' },
    { path: '~/features/safety/components', prefix: 'Safety' },
    { path: '~/features/admin/components', prefix: 'Admin' },
    { path: '~/features/admin-users/components', prefix: 'AdminUsers' },
    { path: '~/features/admin-accounts/components', prefix: 'AdminAccounts' },
    { path: '~/features/admin-queues/components', prefix: 'AdminQueues' },
    { path: '~/features/admin-legal/components', prefix: 'AdminLegal' },
    { path: '~/features/admin-support/components', prefix: 'AdminSupport' },
    { path: '~/features/admin-metrics/components', prefix: 'AdminMetrics' },
  ],

  // ENG-382: only the app-wide `shared/composables`, `shared/utils` and the
  // shell stores in `core/shell` are auto-imported. A feature's composables are
  // imported by path, so nothing a feature exports leaks into the global namespace.
  imports: {
    dirs: ['shared/composables', 'shared/utils', 'core/shell'],
  },

  runtimeConfig: {
    public: {
      apiEndpoint: '', // NUXT_PUBLIC_API_ENDPOINT
      useSsl: 'false', // NUXT_PUBLIC_USE_SSL
      // Absolute origin, used for canonical URLs and the robots sitemap line.
      siteUrl: '', // NUXT_PUBLIC_SITE_URL
      // Anything other than 'production' closes the site to crawlers, so a
      // preview deployment cannot compete with the real one.
      siteEnv: 'development', // NUXT_PUBLIC_SITE_ENV
      // Store listings for the landing badges; a badge without a URL shows "coming soon".
      appStoreUrl: '', // NUXT_PUBLIC_APP_STORE_URL
      playStoreUrl: '', // NUXT_PUBLIC_PLAY_STORE_URL
      // Demo deployments only: a notice on the landing page that this is not a live service, where the sign-in
      // codes land (a catch-all inbox) and who to contact. All empty (the default) hides it.
      demoInboxUrl: '', // NUXT_PUBLIC_DEMO_INBOX_URL
      demoContactName: '', // NUXT_PUBLIC_DEMO_CONTACT_NAME
      demoContactEmail: '', // NUXT_PUBLIC_DEMO_CONTACT_EMAIL
      // Member sign-in (ACC-13): the web OAuth client id and the Apple services
      // id + redirect URI registered for this origin. Empty hides the button.
      googleClientId: '', // NUXT_PUBLIC_GOOGLE_CLIENT_ID
      facebookAppId: '', // NUXT_PUBLIC_FACEBOOK_APP_ID
      appleServicesId: '', // NUXT_PUBLIC_APPLE_SERVICES_ID
      appleRedirectUri: '', // NUXT_PUBLIC_APPLE_REDIRECT_URI
      // Observability (ENG-3, ENG-8, ENG-9). Empty DSN / key disables the tool.
      sentryDsn: '', // NUXT_PUBLIC_SENTRY_DSN
      sentryRelease: '', // NUXT_PUBLIC_SENTRY_RELEASE (git SHA)
      posthogKey: '', // NUXT_PUBLIC_POSTHOG_KEY
      posthogHost: 'https://eu.i.posthog.com', // NUXT_PUBLIC_POSTHOG_HOST
    },
  },

  // Alias @repo/core to source TS (dist is CJS, Vite needs ESM)
  alias: {
    '@repo/core': fileURLToPath(new URL('../../packages/core/src/index.ts', import.meta.url)),
  },

  typescript: {
    strict: true,
  },
});
