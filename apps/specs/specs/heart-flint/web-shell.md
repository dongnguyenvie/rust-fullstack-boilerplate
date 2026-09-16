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
| Admin | `/admin`, `/admin/reports`, `/admin/reports/[id]`, `/admin/photos`, `/admin/flags`, `/admin/users`, `/admin/users/[id]`, `/admin/ban-list`, `/admin/audit`, `/admin/support`, `/admin/config`, `/admin/admins` | `admin` | session with an admin role |

Paths live in `apps/web/config/routes.ts`; nothing else hard-codes them.

## Access rules

Member routes: `middleware/member-auth.global.ts`, reading `useSession()` state
after the graphql plugin restored the session. Same order as mobile (ACC-103).

- `/app/*` without a session → `/sign-in?redirect=<path>`; after sign-in the
  member lands on `<path>` (WEB-14). Only `/app` paths are honoured as
  `redirect`, anything else falls back to `/app/discover`.
- A session with `needsConsent` → `/sign-in/consent` from every member route.
- A session in status `ONBOARDING` → `/onboarding` from `/app/*`; a member who
  finished onboarding is sent from `/onboarding` to `/app/discover`.
- `/sign-in` with a session → the next step above, else `/app/discover`.
- The member guard redirects in dev too.

Admin routes: `middleware/auth.global.ts` (admin auth store).

- `/admin/*` without a session → `/sign-in`; with a session but no admin role
  (`admin` or `moderator`) → `/app/discover`.
- **Dev only:** until admin sign-in ships, a signed-out visitor to `/admin` in
  `nuxt dev` is not redirected (the guard logs the redirect instead), so the
  console skeleton stays browsable.

## Layouts

- **default** — public header (logo, nav, language switcher, Sign in) and footer
  with the legal and support links.
- **auth** — logo and language switcher over a centered card.
- **app** — mobile-like: a bottom tab bar (Discover, Matches, Chat, Profile —
  same order as the mobile app) below `md`; from `md` up the tabs move to a left
  rail and content stays in a phone-width column.
- **admin** — collapsible sidebar with every screen in the table above, and a
  header with language switcher, colour mode and the profile menu. Per-screen
  permissions (ADM screens table) are not enforced in the UI yet.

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
