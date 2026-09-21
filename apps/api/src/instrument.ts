// Must be the first import of main.ts: Sentry patches http, express and graphql as they load (ENG-2).
import * as Sentry from '@sentry/nestjs';
import { scrubEvent } from './modules/@core/observability/sentry-scrub';

// ConfigModule loads .env too late for this file, so read it here; real env vars win.
try {
  process.loadEnvFile();
} catch {
  // No .env file (production passes real env vars).
}

const dsn = process.env.SENTRY_DSN?.trim();
const appEnv = process.env.APP_ENV || process.env.NODE_ENV || 'development';

/** ENG-8: with no DSN Sentry is never initialised and the api runs normally. */
if (dsn) {
  const rate = Number.parseFloat(process.env.SENTRY_TRACES_SAMPLE_RATE ?? '');
  Sentry.init({
    dsn,
    environment: process.env.SENTRY_ENVIRONMENT || appEnv,
    release: process.env.SENTRY_RELEASE || undefined,
    tracesSampleRate: Number.isFinite(rate) ? rate : appEnv === 'production' ? 0.1 : 1,
    beforeSend: (event, hint) => scrubEvent(event, hint),
    beforeBreadcrumb: (breadcrumb) => {
      // Request and query breadcrumbs carry URLs with tokens and GraphQL variables.
      if (breadcrumb.data) breadcrumb.data = {};
      if (breadcrumb.category === 'console') breadcrumb.message = undefined;
      return breadcrumb;
    },
  });
}
