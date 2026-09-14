import { defineStore } from 'pinia';
import { ADMIN_ROLES } from '~/config/routes';

interface AuthUser {
  id: string;
  email: string;
  name: string;
}

interface AuthState {
  token: string | null;
  user: AuthUser | null;
  /** Role names from the API — persisted so /admin survives a reload. */
  roles: string[];
}

/**
 * Session state. The API issues its own JWT (members sign in with email OTP,
 * Google or Apple; admins with email + password + TOTP); the sign-in flows
 * that call `setAuth` land with the auth tickets.
 */
export const useAuthStore = defineStore('auth', {
  state: (): AuthState => ({
    token: null,
    user: null,
    roles: [],
  }),

  getters: {
    isAuthenticated: (state) => !!state.token && !!state.user,

    /** Admin console access: any role in ADMIN_ROLES. */
    isAdmin: (state): boolean => state.roles.some((role) => ADMIN_ROLES.includes(role)),
  },

  actions: {
    setAuth(token: string, user: AuthUser, roles: string[] = []) {
      this.token = token;
      this.user = user;
      this.roles = roles;
    },

    clearAuth() {
      this.token = null;
      this.user = null;
      this.roles = [];
    },
  },

  // pinia-plugin-persistedstate v3: persist session fields to localStorage.
  // Not read by the GraphQL client: member requests use modules/session (in
  // memory only); this store goes when the admin console gets its own auth.
  persist: {
    paths: ['token', 'user', 'roles'],
  },
});
