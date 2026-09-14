# Design Guidelines

Design tokens, theming architecture and color rules for `apps/web`.

> The token architecture below is current. The brand palette (teal + coral) is
> inherited from the starter codebase and will be retuned to the Heart Flint
> brand (purple `#7444C0`, see `SUMMARY.md`) by the web theming ticket; the tier
> and scope rules stay the same.

- **Single source of truth:** `apps/web/assets/css/main.css` (Tailwind v4 CSS-first — there is **no** `tailwind.config.*`; everything is declared in CSS via `@theme`).
- **Verification tool:** `node apps/web/scripts/check-token-contrast.mjs table` — regenerates the WCAG table in the appendix. Must report `Failures: 0` before any token change ships.
- **Live preview:** `/design-system` (dev-only, 404 in production) renders every token, the type scale and all ui components in the four scope × mode combinations.

## Architecture — three tiers

| Tier | What | Who may reference it |
| --- | --- | --- |
| 1. Primitives | Raw oklch ramps: `--brand-50…950` (teal, inherited), `--coral-50…950` (guest), `--neutral-0…950`, status ramps (`--green/amber/red/blue-400/600`) | `main.css` only |
| 2. Semantic | The shadcn set (`background`, `foreground`, `card`, `popover`, `primary`, `secondary`, `muted`, `accent`, `destructive`, `border`, `input`, `ring`, `sidebar-*`, `chart-1…5`) extended with `success`, `warning`, `info` (+`-foreground` each) and `rating` | **The only tier components may use**, via Tailwind utilities (`bg-primary`, `text-muted-foreground`, …) |
| 3. Scopes | `.theme-guest`, `.theme-admin` (light) + their `.dark` variants — each overrides the *same* semantic variable set | Layout files only |

Brand anchors are preserved exactly: `#012622` (brand-950), `#05332e` (brand-900), `#0e8c8c` (brand-600), `#ff385c` (coral-500), `#eef3f1`, `#d8e3df`, `#fff1f3`, `#222222`, `#dddddd`, `#f7f7f7`.

## Surface scopes

| Surface | Layout | Scope class | Feel |
| --- | --- | --- | --- |
| Public site and member app | `layouts/public.vue` | `.theme-guest` | Coral primary, white/warm, Karla, radius 0.625rem, decorative gradient wash |
| Auth (login/register/callback) | `layouts/default.vue` | `.theme-guest` | Same as public — auth is the public-facing front door |
| Back office | `layouts/admin.vue` | `.theme-admin` | Teal, dense, Source Sans 3, radius 0.5rem, dark brand-green sidebar rail |

Each layout applies the scope class **twice**: on its root `<div>` (paints the guest gradient / sets fonts) and on `<html>` via `useHead({ htmlAttrs })`. The html-level class exists because Dialog/Sheet/Select/DropdownMenu/Tooltip **teleport to `<body>`**, outside the layout tree — without it, portaled UI would resolve `:root` tokens instead of the active scope.

`:root` holds the admin-light values as defaults, so anything rendered outside a scope still looks brand-correct.

## Dark mode

- Implemented with `@nuxtjs/color-mode` (`classSuffix: ''`): toggling adds/removes `.dark` on `<html>`; preference persists in `localStorage` (`nuxt-color-mode`). Default is `light`.
- Toggle component: `components/shared/color-mode-toggle.vue`, mounted in the public header and the admin header.
- Tokens flip automatically: `.dark { … }` restyles admin surfaces; `.theme-guest:is(.dark, .dark *) { … }` restyles guest surfaces. **Never** write `dark:bg-gray-800`-style variants in app code — the semantic token already adapts. (`dark:` variants inside stock `components/ui/*` are fine; they reference tokens.)
- The admin sidebar intentionally keeps the same brand-950 green in both modes — it is the brand anchor of the back office.

## Semantic token usage

| Token | Use for |
| --- | --- |
| `background` / `foreground` | Page canvas and default text |
| `card` / `popover` (+`-foreground`) | Elevated surfaces / floating surfaces |
| `primary` (+`-foreground`) | The main CTA of the surface (guest: coral; admin: deep teal) |
| `secondary` (+`-foreground`) | Low-emphasis filled controls |
| `muted` / `muted-foreground` | Subdued fills; secondary text (labels, meta, captions) |
| `accent` (+`-foreground`) | Hover fills, subtle highlights |
| `destructive` (+`-foreground`) | Errors, dangerous actions |
| `success` / `warning` / `info` (+`-foreground`) | Status colors — solid: `bg-success text-success-foreground` |
| `rating` | Review stars only (`fill-rating text-rating`) — decorative, exempt from AA |
| `border` / `input` / `ring` | Hairlines / form-control borders / focus rings |
| `sidebar-*` | Admin sidebar rail only |
| `chart-1…5` | Categorical data-viz series, in order |

**Soft status blocks** (notices, chips) use the opacity pattern — no dedicated tokens needed:

```html
<div class="rounded-lg border border-warning/25 bg-warning/10 p-3">
  <p class="font-semibold text-warning">Sandbox mode</p>
  <p class="text-foreground">Long body copy stays in foreground for readability.</p>
</div>
```

## Non-color tokens

- **Fonts:** self-hosted via `@fontsource-variable/karla` and `@fontsource-variable/source-sans-3` (no render-blocking Google Fonts import). `--font-family-app` is scope-dependent; use `font-sans` (follows scope) or `font-display` for display headings.
- **Radius:** `--radius` = 0.625rem (guest) / 0.5rem (admin); use `rounded-sm/md/lg/xl` which derive from it.
- **Shadows:** `shadow-sm/md/lg` are brand-tinted (teal-black instead of pure black).
- **Z-index scale:** plain vars — `--z-sticky:30, --z-dropdown:40, --z-overlay:50, --z-modal:60, --z-popover:70, --z-toast:80`. Tailwind v4 has no z namespace; use arbitrary syntax: `z-(--z-modal)`. Reserved for global overlay layers (dialogs/dropdowns/toasts) — not yet adopted anywhere. Components that manage their own isolated stacking context (e.g. a third-party widget scoped via `isolate`) set z-index locally and don't need this scale.
- **Spacing:** Tailwind default `--spacing: 0.25rem` (declared explicitly in `@theme`).

## Rules

1. **Components use tier 2 only.** Never reference `--brand-*`/`--coral-*`/`--neutral-*` primitives outside `main.css`.
2. **No hardcoded colors in `.vue` files** — no hex literals, no Tailwind palette classes (`bg-gray-50`, `text-red-500`, `border-amber-200`, …). CI-able check:
   ```bash
   grep -rEn '#[0-9a-fA-F]{3,8}' --include='*.vue' apps/web/{components,modules,pages,layouts} | grep -v '#default'
   grep -rEn '(bg|text|border|ring|fill)-(gray|red|amber|emerald|green|yellow|blue|slate|zinc)-[0-9]+' --include='*.vue' apps/web/{components,modules,pages,layouts}
   ```
   Both must return nothing.
3. **No `dark:` variants in app code** (`modules/`, `pages/`, `layouts/`, `components/` except `components/ui/*`). Tokens adapt on their own.
4. **Exceptions:** stock shadcn files in `components/ui/*` stay as generated; the `/design-system` token viewer uses inline `style="background: var(--…)"` because token names there are dynamic.
5. **Changing/adding a token:** add the primitive (tier 1) → map it in each scope block (tier 3) → register `--color-*` in `@theme inline` (tier 2) → mirror the change in `apps/web/scripts/check-token-contrast.mjs` → run it → paste the regenerated table into the appendix here. A new semantic token must exist in **every** scope × mode set — scope-exclusive variables are not allowed.
6. **Do not create `tailwind.config.*`** — Tailwind v4 is configured entirely in CSS here.

## Guest vs admin at a glance

| | `.theme-guest` | `.theme-admin` |
| --- | --- | --- |
| Primary | coral-600 `#d82552` (coral-400 in dark) | brand-950 `#012622` (brand-300 in dark) |
| Canvas | white, gradient wash | neutral-50, flat |
| Dark canvas | neutral-950 warm black | brand-ink `#060f0f` green-black |
| Font | Karla Variable | Source Sans 3 Variable |
| Radius | 0.625rem | 0.5rem |
| Sidebar | — (inherits, unused) | brand-950 rail, both modes |

## Appendix — WCAG AA contrast matrix (generated)

Generated by `node apps/web/scripts/check-token-contrast.mjs table`. Requirements: 4.5:1 normal text, 3.0:1 UI components. Border/background rows are informational (hairline dividers are not identification-bearing UI).

| Scope | Pair | Ratio | Required | Result |
| --- | --- | --- | --- | --- |
| admin-light | foreground / background | 12.90 | 4.5 | PASS |
| admin-light | card-foreground / card | 13.82 | 4.5 | PASS |
| admin-light | popover-foreground / popover | 13.82 | 4.5 | PASS |
| admin-light | primary-foreground / primary | 16.13 | 4.5 | PASS |
| admin-light | secondary-foreground / secondary | 13.82 | 4.5 | PASS |
| admin-light | muted-foreground / muted | 5.93 | 4.5 | PASS |
| admin-light | muted-foreground / background | 6.21 | 4.5 | PASS |
| admin-light | muted-foreground / card | 6.65 | 4.5 | PASS |
| admin-light | accent-foreground / accent | 10.51 | 4.5 | PASS |
| admin-light | destructive-foreground / destructive | 6.11 | 4.5 | PASS |
| admin-light | destructive / background | 5.70 | 4.5 | PASS |
| admin-light | success-foreground / success | 5.65 | 4.5 | PASS |
| admin-light | warning-foreground / warning | 5.90 | 4.5 | PASS |
| admin-light | info-foreground / info | 5.95 | 4.5 | PASS |
| admin-light | sidebar-foreground / sidebar | 15.18 | 4.5 | PASS |
| admin-light | sidebar-primary-foreground / sidebar-primary | 10.06 | 4.5 | PASS |
| admin-light | sidebar-accent-foreground / sidebar-accent | 9.76 | 4.5 | PASS |
| admin-light | success / success-soft(10% over bg) | 4.60 | 4.5 | PASS |
| admin-light | warning / warning-soft(10% over bg) | 4.80 | 4.5 | PASS |
| admin-light | info / info-soft(10% over bg) | 4.82 | 4.5 | PASS |
| admin-light | destructive / destructive-soft(10% over bg) | 4.83 | 4.5 | PASS |
| admin-light | sidebar-fg@60% / sidebar | 6.23 | 4.5 | PASS |
| admin-light | ring / background (UI) | 3.81 | 3.0 | PASS |
| admin-light | input / card (UI) | 3.39 | 3.0 | PASS |
| admin-light | primary / background (UI) | 15.06 | 3.0 | PASS |
| admin-light | border / background (info) | 1.23 | — | info |
| admin-dark | foreground / background | 18.21 | 4.5 | PASS |
| admin-dark | card-foreground / card | 16.57 | 4.5 | PASS |
| admin-dark | popover-foreground / popover | 16.57 | 4.5 | PASS |
| admin-dark | primary-foreground / primary | 10.06 | 4.5 | PASS |
| admin-dark | secondary-foreground / secondary | 13.00 | 4.5 | PASS |
| admin-dark | muted-foreground / muted | 8.62 | 4.5 | PASS |
| admin-dark | muted-foreground / background | 12.07 | 4.5 | PASS |
| admin-dark | muted-foreground / card | 10.99 | 4.5 | PASS |
| admin-dark | accent-foreground / accent | 9.18 | 4.5 | PASS |
| admin-dark | destructive-foreground / destructive | 6.51 | 4.5 | PASS |
| admin-dark | destructive / background | 6.76 | 4.5 | PASS |
| admin-dark | success-foreground / success | 9.54 | 4.5 | PASS |
| admin-dark | warning-foreground / warning | 9.82 | 4.5 | PASS |
| admin-dark | info-foreground / info | 7.64 | 4.5 | PASS |
| admin-dark | sidebar-foreground / sidebar | 15.18 | 4.5 | PASS |
| admin-dark | sidebar-primary-foreground / sidebar-primary | 10.06 | 4.5 | PASS |
| admin-dark | sidebar-accent-foreground / sidebar-accent | 9.76 | 4.5 | PASS |
| admin-dark | success / success-soft(10% over bg) | 8.46 | 4.5 | PASS |
| admin-dark | warning / warning-soft(10% over bg) | 8.75 | 4.5 | PASS |
| admin-dark | info / info-soft(10% over bg) | 6.93 | 4.5 | PASS |
| admin-dark | destructive / destructive-soft(10% over bg) | 6.10 | 4.5 | PASS |
| admin-dark | sidebar-fg@60% / sidebar | 6.23 | 4.5 | PASS |
| admin-dark | ring / background (UI) | 8.97 | 3.0 | PASS |
| admin-dark | input / card (UI) | 4.32 | 3.0 | PASS |
| admin-dark | primary / background (UI) | 12.07 | 3.0 | PASS |
| admin-dark | border / background (info) | 1.98 | — | info |
| guest-light | foreground / background | 15.91 | 4.5 | PASS |
| guest-light | card-foreground / card | 15.91 | 4.5 | PASS |
| guest-light | popover-foreground / popover | 15.91 | 4.5 | PASS |
| guest-light | primary-foreground / primary | 4.89 | 4.5 | PASS |
| guest-light | secondary-foreground / secondary | 14.85 | 4.5 | PASS |
| guest-light | muted-foreground / muted | 4.63 | 4.5 | PASS |
| guest-light | muted-foreground / background | 4.96 | 4.5 | PASS |
| guest-light | muted-foreground / card | 4.96 | 4.5 | PASS |
| guest-light | accent-foreground / accent | 14.49 | 4.5 | PASS |
| guest-light | destructive-foreground / destructive | 6.11 | 4.5 | PASS |
| guest-light | destructive / background | 6.11 | 4.5 | PASS |
| guest-light | success-foreground / success | 5.65 | 4.5 | PASS |
| guest-light | warning-foreground / warning | 5.90 | 4.5 | PASS |
| guest-light | info-foreground / info | 5.95 | 4.5 | PASS |
| guest-light | sidebar-foreground / sidebar | 15.18 | 4.5 | PASS |
| guest-light | sidebar-primary-foreground / sidebar-primary | 10.06 | 4.5 | PASS |
| guest-light | sidebar-accent-foreground / sidebar-accent | 9.76 | 4.5 | PASS |
| guest-light | success / success-soft(10% over bg) | 4.91 | 4.5 | PASS |
| guest-light | warning / warning-soft(10% over bg) | 5.13 | 4.5 | PASS |
| guest-light | info / info-soft(10% over bg) | 5.15 | 4.5 | PASS |
| guest-light | destructive / destructive-soft(10% over bg) | 5.16 | 4.5 | PASS |
| guest-light | sidebar-fg@60% / sidebar | 6.23 | 4.5 | PASS |
| guest-light | ring / background (UI) | 4.89 | 3.0 | PASS |
| guest-light | input / card (UI) | 3.43 | 3.0 | PASS |
| guest-light | primary / background (UI) | 4.89 | 3.0 | PASS |
| guest-light | border / background (info) | 1.36 | — | info |
| guest-dark | foreground / background | 17.40 | 4.5 | PASS |
| guest-dark | card-foreground / card | 14.85 | 4.5 | PASS |
| guest-dark | popover-foreground / popover | 14.85 | 4.5 | PASS |
| guest-dark | primary-foreground / primary | 7.60 | 4.5 | PASS |
| guest-dark | secondary-foreground / secondary | 11.84 | 4.5 | PASS |
| guest-dark | muted-foreground / muted | 6.34 | 4.5 | PASS |
| guest-dark | muted-foreground / background | 9.31 | 4.5 | PASS |
| guest-dark | muted-foreground / card | 7.95 | 4.5 | PASS |
| guest-dark | accent-foreground / accent | 13.61 | 4.5 | PASS |
| guest-dark | destructive-foreground / destructive | 6.51 | 4.5 | PASS |
| guest-dark | destructive / background | 6.51 | 4.5 | PASS |
| guest-dark | success-foreground / success | 9.54 | 4.5 | PASS |
| guest-dark | warning-foreground / warning | 9.82 | 4.5 | PASS |
| guest-dark | info-foreground / info | 7.64 | 4.5 | PASS |
| guest-dark | sidebar-foreground / sidebar | 15.18 | 4.5 | PASS |
| guest-dark | sidebar-primary-foreground / sidebar-primary | 10.06 | 4.5 | PASS |
| guest-dark | sidebar-accent-foreground / sidebar-accent | 9.76 | 4.5 | PASS |
| guest-dark | success / success-soft(10% over bg) | 8.06 | 4.5 | PASS |
| guest-dark | warning / warning-soft(10% over bg) | 8.26 | 4.5 | PASS |
| guest-dark | info / info-soft(10% over bg) | 6.61 | 4.5 | PASS |
| guest-dark | destructive / destructive-soft(10% over bg) | 5.77 | 4.5 | PASS |
| guest-dark | sidebar-fg@60% / sidebar | 6.23 | 4.5 | PASS |
| guest-dark | ring / background (UI) | 7.60 | 3.0 | PASS |
| guest-dark | input / card (UI) | 4.64 | 3.0 | PASS |
| guest-dark | primary / background (UI) | 7.60 | 3.0 | PASS |
| guest-dark | border / background (info) | 1.47 | — | info |

Gamut check:

Failures: 0
