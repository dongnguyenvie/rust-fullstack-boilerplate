import type { ConsumableKindValue, PaidTier, PaywallEntry } from '@repo/core';
import type { Href } from 'expo-router';

type Params = Record<string, string>;

/**
 * ENG-108: every in-app navigation target. Paths carry no group prefix (`/welcome`, not
 * `/(auth)/welcome`); the URL is the public contract shared with deep links and push `url`s.
 */
export const routes = {
  root: '/',

  // (auth)
  welcome: '/welcome',
  consent: '/consent',
  email: '/email',
  phone: '/phone',
  code: (params: Params): Href => ({ pathname: '/code', params }),
  banned: (params: Params): Href => ({ pathname: '/banned', params }),
  restore: (params: Params): Href => ({ pathname: '/restore', params }),

  // (onboarding)
  onboarding: '/onboarding',
  underage: '/underage',

  // (tabs)
  discover: '/discover',
  passport: '/discover/passport',
  explore: (theme: string): Href => ({ pathname: '/discover/explore/[theme]', params: { theme } }),
  matches: '/matches',
  likes: '/matches/likes',
  matchDetail: (matchId: string): Href => ({ pathname: '/matches/[matchId]', params: { matchId } }),
  chats: '/chat',
  profile: '/profile',
  profileEdit: '/profile/edit',
  profilePreview: '/profile/preview',
  verification: '/profile/verification',
  discoverySettings: '/profile/discovery',

  // Root modals
  chat: (conversationId: string): Href => ({
    pathname: '/chat/[conversationId]',
    params: { conversationId },
  }),
  call: (callId: string): Href => ({ pathname: '/call/[callId]', params: { callId } }),
  matchCelebration: (matchId: string): Href => ({ pathname: '/match/[matchId]', params: { matchId } }),
  paywall: (entry: PaywallEntry, tier?: PaidTier): Href => ({
    pathname: '/paywall',
    params: tier ? { entry, tier } : { entry },
  }),
  store: (kind?: ConsumableKindValue): Href => (kind ? { pathname: '/store', params: { kind } } : '/store'),

  // Root stacks
  legal: (document: string): Href => ({ pathname: '/legal/[document]', params: { document } }),
  safety: '/safety',
  safetyContacts: '/safety/contacts',
  support: (category?: string): Href =>
    category ? { pathname: '/support', params: { category } } : '/support',
  settings: '/settings',
  settingsEmail: '/settings/email',
  settingsPhone: '/settings/phone',
  signInMethods: '/settings/sign-in-methods',
  subscription: '/settings/subscription',
  invite: '/settings/invite',
  notificationSettings: '/settings/notifications',
  dataExport: '/settings/data-export',
  deleteAccount: '/settings/delete-account',
} as const satisfies Record<string, Href | ((...args: never[]) => Href)>;
