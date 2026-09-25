import { RoleName } from '@repo/core';

/**
 * Centralized route path registry.
 * Prevents magic strings across the app.
 *
 * Nav entries carry an i18n key (`labelKey`), never the label itself: every
 * string the user reads comes from i18n/locales/*.json.
 */
export const ROUTES = {
  /** Anyone, signed in or not. */
  public: {
    home: '/',
    terms: '/terms',
    privacy: '/privacy',
    communityGuidelines: '/community-guidelines',
    support: '/support',
    maintenance: '/maintenance',
  },
  auth: {
    signIn: '/sign-in',
    /** New ToS / Privacy versions to accept (ACC-27). */
    consent: '/sign-in/consent',
    /** Restore an account pending deletion (ACC-62, WEB-30). */
    restore: '/sign-in/restore',
  },
  /** First-run profile setup; members in status ONBOARDING only. */
  onboarding: {
    home: '/onboarding',
  },
  /** The web version of the member app — needs a session. */
  app: {
    discover: '/app/discover',
    matches: '/app/matches',
    match: (id: string) => `/app/matches/${id}`,
    chats: '/app/chats',
    conversation: (id: string) => `/app/chats/${id}`,
    likes: '/app/likes',
    profile: '/app/profile',
    profilePreview: '/app/profile/preview',
    settings: '/app/settings',
    subscription: '/app/settings/subscription',
    /** Download my data; the export-ready email links here (ACC-142). */
    settingsData: '/app/settings/data',
    /** Safety center: report a past match, guidelines (SAF-13, WEB-70). */
    safety: '/app/safety',
  },
  /** Admin console — needs a session with an admin role. */
  admin: {
    dashboard: '/admin',
    reports: '/admin/reports',
    reportDetail: (id: string) => `/admin/reports/${id}`,
    photos: '/admin/photos',
    flags: '/admin/flags',
    users: '/admin/users',
    userDetail: (id: string) => `/admin/users/${id}`,
    banList: '/admin/ban-list',
    audit: '/admin/audit',
    support: '/admin/support',
    config: '/admin/config',
    admins: '/admin/admins',
  },
} as const;

export const APP_ROUTES_PREFIX = '/app';
export const ADMIN_ROUTES_PREFIX = '/admin';
export const ONBOARDING_ROUTES_PREFIX = '/onboarding';

/** Header nav on the public pages. */
export const PUBLIC_NAV = [
  { labelKey: 'nav.public.home', to: ROUTES.public.home },
  { labelKey: 'nav.public.communityGuidelines', to: ROUTES.public.communityGuidelines },
  { labelKey: 'nav.public.support', to: ROUTES.public.support },
] as const;

/** Footer links on the public pages. */
export const PUBLIC_FOOTER_LINKS = [
  { labelKey: 'nav.public.terms', to: ROUTES.public.terms },
  { labelKey: 'nav.public.privacy', to: ROUTES.public.privacy },
  { labelKey: 'nav.public.communityGuidelines', to: ROUTES.public.communityGuidelines },
  { labelKey: 'nav.public.support', to: ROUTES.public.support },
] as const;

/**
 * The member app's four tabs, same order as the mobile app. Rendered as a
 * bottom tab bar on small screens and a left rail on desktop. `icon` is a
 * lucide-vue-next component name resolved by the nav components.
 */
export const APP_NAV = [
  { labelKey: 'nav.app.discover', to: ROUTES.app.discover, icon: 'Flame' },
  { labelKey: 'nav.app.matches', to: ROUTES.app.matches, icon: 'Heart' },
  { labelKey: 'nav.app.chat', to: ROUTES.app.chats, icon: 'MessageCircle' },
  { labelKey: 'nav.app.profile', to: ROUTES.app.profile, icon: 'User' },
] as const;

/** Admin console sidebar. */
export const ADMIN_NAV = [
  { labelKey: 'nav.admin.dashboard', to: ROUTES.admin.dashboard, icon: 'LayoutDashboard' },
  { labelKey: 'nav.admin.reports', to: ROUTES.admin.reports, icon: 'Flag' },
  { labelKey: 'nav.admin.photos', to: ROUTES.admin.photos, icon: 'Images' },
  { labelKey: 'nav.admin.flags', to: ROUTES.admin.flags, icon: 'ShieldAlert' },
  { labelKey: 'nav.admin.users', to: ROUTES.admin.users, icon: 'Users' },
  { labelKey: 'nav.admin.banList', to: ROUTES.admin.banList, icon: 'Ban' },
  { labelKey: 'nav.admin.auditLog', to: ROUTES.admin.audit, icon: 'ScrollText' },
  { labelKey: 'nav.admin.support', to: ROUTES.admin.support, icon: 'LifeBuoy' },
  { labelKey: 'nav.admin.config', to: ROUTES.admin.config, icon: 'Settings' },
  { labelKey: 'nav.admin.admins', to: ROUTES.admin.admins, icon: 'UserCog' },
] as const;

/** Roles allowed into the admin console (ACC-85). */
export const ADMIN_ROLES: readonly string[] = [RoleName.ADMIN, RoleName.MODERATOR];
