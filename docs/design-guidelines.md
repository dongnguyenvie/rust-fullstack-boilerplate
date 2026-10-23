# Design guidelines

Design tokens and theming rules for `apps/web`. The visual reference is
[`mockups/heart-flint-redesign.html`](../mockups/heart-flint-redesign.html).

- **Single source of truth:** `apps/web/app/assets/css/main.css` (Tailwind v4, CSS-first:
  there is no `tailwind.config.*`; everything is declared in CSS via `@theme`). Its
  header comment is the authoritative description of the palette ("Ember & Plum").
- **Live preview:** `/design-system` (dev only) renders every token, the type scale
  and the ui components.

## Three tiers

| Tier | What | Who may reference it |
| --- | --- | --- |
| 1. Primitives | Raw hex ramps: plum, ember, warm neutral, action and status colours | `main.css` only (the plum ramp is also exposed as `bg-plum-50 …` for chips) |
| 2. Semantic | The shadcn set (`background`, `foreground`, `card`, `popover`, `primary`, `secondary`, `muted`, `accent`, `destructive`, `border`, `input`, `ring`, `sidebar-*`, `chart-1…5`) plus `success`, `warning`, `info`, the swipe actions `like` / `pass` / `super-like` / `boost` / `gold` and `soft-foreground` | **The only tier components may use**, via Tailwind utilities (`bg-primary`, `text-muted-foreground`, `text-like`, …), plus the gradient utilities `bg-brand`, `bg-plum`, `bg-photo-overlay`, `text-brand` |
| 3. Scopes | `.theme-app` (public pages and member app) and `.theme-admin` (admin console: denser radius and controls) | Layout files only |

## Scopes

| Surface | Layout | Scope class |
| --- | --- | --- |
| Public pages, legal pages | `layouts/default.vue` | `.theme-app` |
| Sign in, onboarding | `layouts/auth.vue` | `.theme-app` |
| Member app (`/app/**`) | `layouts/app.vue` | `.theme-app` |
| Admin console (`/admin/**`) | `layouts/admin.vue` | `.theme-admin` |

Each layout applies its scope class twice: on its root `<div>` and on `<html>` via
`useHead({ htmlAttrs })`. The html-level class is needed because Dialog, Sheet,
Select, DropdownMenu and Tooltip teleport to `<body>`, outside the layout tree.

Both scopes use Plus Jakarta Sans for UI text and Fraunces for display headings
(`font-display`).

## Dark mode

- `@nuxtjs/color-mode` (`classSuffix: ''`) toggles `.dark` on `<html>`; the
  preference persists in `localStorage` (`nuxt-color-mode`).
- Toggle: `components/shared/color-mode-toggle.vue`.
- Tokens flip by themselves. Never write `dark:bg-gray-800`-style variants in app
  code; `dark:` variants inside stock `components/ui/*` are fine because they
  reference tokens.

## Rules

1. Components use tier 2 only. No hex values and no Tailwind palette classes
   (`bg-gray-*`, `text-rose-500`) in `.vue` files.
2. The brand gradient (`bg-brand`) is for the one primary action of a screen.
3. Swipe-action colours (`like`, `pass`, `super-like`, `boost`, `gold`) are icon
   and fill colours, never text colours; text that carries meaning uses
   `success` / `destructive` / `info`.
4. Font sizes come from the named scale (`text-2xs`, `text-13`, …, ENG-141); an
   arbitrary size is allowed only for a one-off display size, in rem.
5. Text pairings pass WCAG AA (4.5:1). Check a new pairing before adding it.
6. Stock shadcn files in `components/ui/*` stay as generated; the
   `/design-system` viewer may use inline `style="background: var(--…)"` because its
   token names are dynamic.
