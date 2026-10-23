import { PermissionKey } from '@repo/core';
import type { RouteMap } from 'vue-router';

/**
 * Every path the typed router knows, from the files in app/pages (`experimental.typedPages`).
 * The Nitro project also compiles this file (server routes import the public paths) without the
 * router types; there `RoutePath` is `string` and any path passes.
 */
type RoutePath = RouteMap[keyof RouteMap]['path'];
type StaticPath = string extends RoutePath ? string : Exclude<RoutePath, `${string}:${string}`>;
type ParamPath = string extends RoutePath ? string : Exclude<RoutePath, StaticPath>;

/** A path that exists in app/pages: a typo or a removed page is a compile error (ENG-385). */
const page = <P extends StaticPath>(path: P): P => path;

/** A `[param]` page's path builder, from the pattern the typed router generates (`/admin/users/:id()`). */
const pageWith =
  <P extends ParamPath>(pattern: P) =>
  (value: string): string =>
    String(pattern).replace(/:\w+\(\)/, value);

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
    home: page('/'),
    terms: page('/terms'),
    privacy: page('/privacy'),
    communityGuidelines: page('/community-guidelines'),
    support: page('/support'),
    maintenance: page('/maintenance'),
  },
  auth: {
    signIn: page('/sign-in'),
    /** New ToS / Privacy versions to accept (ACC-27). */
    consent: page('/sign-in/consent'),
    /** Restore an account pending deletion (ACC-62, WEB-30). */
    restore: page('/sign-in/restore'),
    /** Banned / suspended sign-in: reason and appeal form (MOD-89). */
    appeal: page('/appeal'),
  },
  /** First-run profile setup; members in status ONBOARDING only. */
  onboarding: {
    home: page('/onboarding'),
  },
  /** The web version of the member app — needs a session. */
  app: {
    discover: page('/app/discover'),
    matches: page('/app/matches'),
    matchDetail: pageWith('/app/matches/:id()'),
    chats: page('/app/chats'),
    chatDetail: pageWith('/app/chats/:id()'),
    likes: page('/app/likes'),
    /** Today's Top Picks (DIS-134). */
    topPicks: page('/app/top-picks'),
    /** Explore themes and one theme's deck (DIS-134). */
    explore: page('/app/explore'),
    exploreTheme: pageWith('/app/explore/:theme()'),
    profile: page('/app/profile'),
    profilePreview: page('/app/profile/preview'),
    settings: page('/app/settings'),
    settingsSubscription: page('/app/settings/subscription'),
    /** Invite a friend: link, progress, enter a code (SUB-36). */
    invite: page('/app/invite'),
    /** Download my data; the export-ready email links here (ACC-142). */
    settingsData: page('/app/settings/data'),
    /** Safety center: report a past match, guidelines (SAF-13, WEB-70). */
    safety: page('/app/safety'),
  },
  /** Admin console — needs a session with an admin role. */
  admin: {
    /** Email + password, then TOTP (ACC-81, ACC-82); outside the console guard. */
    signIn: page('/admin/sign-in'),
    /** The signed-in admin's own password; forced while `mustChangePassword`. */
    account: page('/admin/account'),
    dashboard: page('/admin'),
    reports: page('/admin/reports'),
    reportDetail: pageWith('/admin/reports/:id()'),
    photos: page('/admin/photos'),
    verifications: page('/admin/verifications'),
    /** Ban and suspension appeals (MOD-84). */
    appeals: page('/admin/appeals'),
    flags: page('/admin/flags'),
    users: page('/admin/users'),
    userDetail: pageWith('/admin/users/:id()'),
    banList: page('/admin/ban-list'),
    audit: page('/admin/audit'),
    metrics: page('/admin/metrics'),
    /** Marketing email campaigns (ADM-34); `new` opens an empty draft. */
    campaigns: page('/admin/campaigns'),
    campaignDetail: pageWith('/admin/campaigns/:id()'),
    /** Server promo codes (SUB-28). */
    promoCodes: page('/admin/promo-codes'),
    support: page('/admin/support'),
    /** Versions, store URLs, maintenance (ADM-30). */
    settings: page('/admin/settings'),
    /** Legal document versions (ADM-31). */
    legal: page('/admin/legal'),
    admins: page('/admin/admins'),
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
  { labelKey: 'nav.app.chats', to: ROUTES.app.chats, icon: 'MessageCircle' },
  { labelKey: 'nav.app.profile', to: ROUTES.app.profile, icon: 'User' },
] as const;

/**
 * Discover's own sections (DIS-134): extra rail entries on desktop, and the
 * "For you · Top Picks · Explore" switch on top of each section's page.
 */
export const DISCOVER_NAV = [
  { labelKey: 'nav.app.topPicks', to: ROUTES.app.topPicks, icon: 'Crown' },
  { labelKey: 'nav.app.explore', to: ROUTES.app.explore, icon: 'Compass' },
] as const;

/**
 * Admin console sidebar. `permission` is the one the screen needs (admin.md
 * Screens); the sidebar hides what the admin's role lacks and the admin guard
 * refuses the route (ADM-7). `null`: any admin.
 */
export const ADMIN_NAV = [
  { labelKey: 'nav.admin.dashboard', to: ROUTES.admin.dashboard, icon: 'LayoutDashboard', permission: null },
  { labelKey: 'nav.admin.users', to: ROUTES.admin.users, icon: 'Users', permission: PermissionKey.USER_READ },
  {
    labelKey: 'nav.admin.reports',
    to: ROUTES.admin.reports,
    icon: 'Flag',
    permission: PermissionKey.REPORT_READ,
  },
  {
    labelKey: 'nav.admin.photos',
    to: ROUTES.admin.photos,
    icon: 'Images',
    permission: PermissionKey.PHOTO_REVIEW,
  },
  {
    labelKey: 'nav.admin.verifications',
    to: ROUTES.admin.verifications,
    icon: 'BadgeCheck',
    permission: PermissionKey.PHOTO_REVIEW,
  },
  {
    labelKey: 'nav.admin.appeals',
    to: ROUTES.admin.appeals,
    icon: 'Gavel',
    permission: PermissionKey.REPORT_READ,
  },
  {
    labelKey: 'nav.admin.flags',
    to: ROUTES.admin.flags,
    icon: 'ShieldAlert',
    permission: PermissionKey.FLAG_REVIEW,
  },
  {
    labelKey: 'nav.admin.banList',
    to: ROUTES.admin.banList,
    icon: 'Ban',
    permission: PermissionKey.BAN_LIST_READ,
  },
  {
    labelKey: 'nav.admin.support',
    to: ROUTES.admin.support,
    icon: 'LifeBuoy',
    permission: PermissionKey.SUPPORT_READ,
  },
  {
    labelKey: 'nav.admin.metrics',
    to: ROUTES.admin.metrics,
    icon: 'LineChart',
    permission: PermissionKey.METRICS_READ,
  },
  {
    labelKey: 'nav.admin.audit',
    to: ROUTES.admin.audit,
    icon: 'ScrollText',
    permission: PermissionKey.AUDIT_READ,
  },
  {
    labelKey: 'nav.admin.campaigns',
    to: ROUTES.admin.campaigns,
    icon: 'Mail',
    permission: PermissionKey.CAMPAIGN_WRITE,
  },
  {
    labelKey: 'nav.admin.promoCodes',
    to: ROUTES.admin.promoCodes,
    icon: 'Ticket',
    permission: PermissionKey.APP_CONFIG_WRITE,
  },
  {
    labelKey: 'nav.admin.settings',
    to: ROUTES.admin.settings,
    icon: 'Settings',
    permission: PermissionKey.APP_CONFIG_WRITE,
  },
  {
    labelKey: 'nav.admin.legal',
    to: ROUTES.admin.legal,
    icon: 'FileText',
    permission: PermissionKey.APP_CONFIG_WRITE,
  },
  {
    labelKey: 'nav.admin.admins',
    to: ROUTES.admin.admins,
    icon: 'UserCog',
    permission: PermissionKey.ADMIN_WRITE,
  },
] as const;
