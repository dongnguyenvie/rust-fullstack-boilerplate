import { ADMIN_ROUTES_PREFIX, APP_ROUTES_PREFIX, ROUTES } from '~/config/routes';
import { useAuthStore } from '~/stores/auth-store';

/**
 * Global auth middleware.
 *
 * Public pages and /sign-in are open. `/app/*` needs a session; `/admin/*`
 * needs a session with an admin role, and a signed-in member without one is
 * sent to the app instead.
 *
 * Until the sign-in flows exist there is no way to get a session, so in dev
 * the guard only logs what it would do — the route skeleton stays browsable.
 */
export default defineNuxtRouteMiddleware((to) => {
  const authStore = useAuthStore();

  const isAppRoute = to.path.startsWith(APP_ROUTES_PREFIX);
  const isAdminRoute = to.path.startsWith(ADMIN_ROUTES_PREFIX);

  let redirect: string | null = null;
  if (to.path === ROUTES.auth.signIn && authStore.isAuthenticated) {
    redirect = authStore.isAdmin ? ROUTES.admin.dashboard : ROUTES.app.discover;
  } else if ((isAppRoute || isAdminRoute) && !authStore.isAuthenticated) {
    redirect = ROUTES.auth.signIn;
  } else if (isAdminRoute && !authStore.isAdmin) {
    redirect = ROUTES.app.discover;
  }

  if (!redirect) return;
  if (import.meta.dev && !authStore.isAuthenticated) {
    console.info(`[auth] dev: would redirect ${to.path} → ${redirect}`);
    return;
  }
  return navigateTo(redirect);
});
