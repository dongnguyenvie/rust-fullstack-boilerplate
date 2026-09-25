---
title: Web shell
description: Route map, layouts, access rules, language handling and design tokens of apps/web.
order: 50
---

# Web shell

`apps/web` (Nuxt 3, SPA) serves three areas: the **public pages**, the **web
version of the member app** and the **admin console**. Product rules for the web
are in [Web](/specs/heart-flint/web) and [Admin](/specs/heart-flint/admin); this
file records how the shell implements them.

## Routes

| Area | Path | Layout | Access |
|---|---|---|---|
| Public | `/` (landing) | `default` | anyone |
| Public | `/terms`, `/privacy`, `/community-guidelines` | `default` | anyone |
| Public | `/support` | `default` | anyone |
| Auth | `/sign-in` | `auth` | signed out (a session is sent on to its home) |
| Auth | `/sign-in/consent` | `auth` | session with `needsConsent` (ACC-27) |
| Onboarding | `/onboarding` | `auth` | session in status `ONBOARDING` |
| App | `/app` → redirects to `/app/discover` | — | session |
| App | `/app/discover`, `/app/matches`, `/app/matches/[id]`, `/app/chats`, `/app/chats/[id]` (conversation id), `/app/likes`, `/app/profile`, `/app/settings` | `app` | session |
| Admin | `/admin/sign-in` | none (own card) | signed-out admin (a session is sent on to `/admin`) |
| Admin | `/admin`, `/admin/reports`, `/admin/reports/[id]`, `/admin/photos`, `/admin/flags`, `/admin/users`, `/admin/users/[id]`, `/admin/ban-list`, `/admin/audit`, `/admin/support`, `/admin/config`, `/admin/admins`, `/admin/account` | `admin` | admin session with the screen's permission ([Admin](/specs/heart-flint/admin#screens)) |

Paths live in `apps/web/config/routes.ts`; nothing else hard-codes them.

## Access rules

Member routes: `middleware/member-auth.global.ts`, reading `useSession()` state
after the graphql plugin restored the session. Same order as mobile (ACC-123).

- `/app/*` without a session → `/sign-in?redirect=<path>`; after sign-in the
  member lands on `<path>` (WEB-14). Only `/app` paths are honoured as
  `redirect`, anything else falls back to `/app/discover`.
- A session with `needsConsent` → `/sign-in/consent` from every member route.
- A session in status `ONBOARDING` → `/onboarding` from `/app/*`; a member who
  finished onboarding is sent from `/onboarding` to `/app/discover`.
- `/sign-in` with a session → the next step above, else `/app/discover`.
- The member guard redirects in dev too.

Admin routes: `middleware/admin-auth.global.ts` (admin session store). The admin
session is separate from the member one (ADM-1): its refresh token lives in its
own httpOnly cookie (`hf_admin_refresh`, path `/api/admin-session`), set and read
only by the `server/api/admin-session/*` routes; the access token stays in memory.
A reload restores it through that cookie.

- `/admin/*` without an admin session → `/admin/sign-in?redirect=<path>`; after
  sign-in the admin lands on `<path>` (only `/admin` paths are honoured). A member
  session gives no access.
- An admin with `mustChangePassword` → `/admin/account` from every admin route
  until the password is changed.
- A screen whose permission the admin lacks → `/admin`. Sub-routes inherit their
  section's permission (`/admin/users/:id` needs `user:read`).
- `/admin/sign-in` with a session → `/admin`.
- An expired admin session (refresh fails) sends the admin to `/admin/sign-in`.
- The guard redirects in dev too.

## Layouts

- **default** — public header (logo, nav, language switcher, Sign in) and footer
  with the legal and support links.
- **auth** — logo and language switcher over a centered card.
- **app** — mobile-like: a bottom tab bar (Discover, Matches, Chat, Profile —
  same order as the mobile app) below `md`; from `md` up the tabs move to a left
  rail and content stays in a phone-width column.
- **admin** — collapsible sidebar with the screens the admin's permissions
  allow (from `adminMe`), and a header with language switcher, colour mode and the
  profile menu (email, role, Account, Sign out).

## Language

- English and Vietnamese, default English. Messages in
  `apps/web/i18n/locales/{en,vi}.json`; both files carry the same keys.
- No browser detection (APP-2): the first visit is English. The language
  switcher stores the choice in the `hf_locale` cookie, re-applied on load.
- Public pages: `/` is English, `/vi/...` Vietnamese (`prefix_except_default`); the member app, admin and sign-in are unprefixed (WEB-12a). The public pages are server-rendered via route rules (the rest stays SPA, WEB-10).
- No UI string is hard-coded in components. The one exception is the dev-only
  `/design-system` gallery, whose sample copy is fixture data (it 404s in
  production builds).

## Design tokens

From the tinder-expo reference, defined once in `apps/web/assets/css/main.css`:

| Token | Value | Use |
|---|---|---|
| `primary` | purple `#7444C0` | brand, primary buttons, active tab |
| gray | `#757E90` | neutral ramp anchor |
| `foreground` | dark `#363636` | body text (light mode) |
| `like` | `#21D07C` | like button icon |
| `pass` | `#F06795` | pass button icon |
| `super-like` | `#3CA3E8` | super-like button icon |

White cards, `rounded-2xl` (radius 1rem in the member scopes, 0.5rem in the
admin console), round action buttons. The swipe colours are icon colours on
white buttons, never text colours: text that carries meaning uses
`success` / `destructive` / `info`, which are AA-contrast shades of the same
hues. Two scopes: `.theme-app` (public + member app, Karla) and `.theme-admin`
(admin console, Source Sans 3); `.dark` flips both.
