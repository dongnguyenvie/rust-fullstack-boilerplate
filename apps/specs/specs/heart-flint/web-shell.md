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
| App | `/app` → redirects to `/app/discover` | — | session |
| App | `/app/discover`, `/app/matches`, `/app/matches/[id]`, `/app/chats`, `/app/chats/[id]` (conversation id), `/app/likes`, `/app/profile`, `/app/settings` | `app` | session |
| Admin | `/admin`, `/admin/reports`, `/admin/reports/[id]`, `/admin/photos`, `/admin/flags`, `/admin/users`, `/admin/users/[id]`, `/admin/ban-list`, `/admin/audit`, `/admin/support`, `/admin/config`, `/admin/admins` | `admin` | session with an admin role |

Paths live in `apps/web/config/routes.ts`; nothing else hard-codes them.

## Access rules

- `/app/*` without a session → `/sign-in`.
- `/admin/*` without a session → `/sign-in`; with a session but no admin role
  (`admin` or `moderator`) → `/app/discover`.
- `/sign-in` with a session → `/admin` for admins, `/app/discover` otherwise.
- **Dev only:** until the sign-in flows ship, a signed-out visitor in `nuxt dev`
  is not redirected (the guard logs the redirect instead), so the skeleton
  stays browsable. Production builds always enforce the rules above.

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
- One URL per page for now (`no_prefix` strategy) — see open items.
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

## Open items

- **WEB-12 `/vi/...` URLs** for the public pages: today the public pages use
  `no_prefix` like the rest of the app. Moving them to a `/vi/` prefix (and
  keeping `/app` and `/admin` unprefixed, driven by the member's `locale`)
  comes with the public-pages ticket.
- **WEB-10 server-rendered legal pages**: the app is built with `ssr: false`;
  rendering `/`, `/terms`, `/privacy`, `/community-guidelines` and `/support`
  on the server comes with the same ticket.
- **WEB-14 return after sign-in**: the guard sends signed-out visitors to
  `/sign-in` but does not yet carry the original path.
