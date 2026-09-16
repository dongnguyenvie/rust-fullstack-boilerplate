import { ADMIN_ROUTES_PREFIX, ROUTES } from '~/config/routes';
import { useAuthStore } from '~/stores/auth-store';

/**
 * Admin console guard. Member routes (`/app`, `/onboarding`, `/sign-in`) are
 * handled by member-auth.global.ts.
 *
 * `/admin/*` needs a session with an admin role, and a signed-in member
 * without one is sent to the app instead. Until admin sign-in exists there is
 * no way to get an admin session, so in dev the guard only logs what it would
 * do — the console skeleton stays browsable.
 */
export default defineNuxtRouteMiddleware((to) => {
  if (!to.path.startsWith(ADMIN_ROUTES_PREFIX)) return;
  const authStore = useAuthStore();

  let redirect: string | null = null;
  if (!authStore.isAuthenticated) redirect = ROUTES.auth.signIn;
  else if (!authStore.isAdmin) redirect = ROUTES.app.discover;

  if (!redirect) return;
  if (import.meta.dev && !authStore.isAuthenticated) {
    console.info(`[auth] dev: would redirect ${to.path} → ${redirect}`);
    return;
  }
  return navigateTo(redirect);
});
