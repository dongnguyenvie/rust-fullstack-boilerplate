/**
 * Ember & Plum (mockups/heart-flint-redesign.html, section 07): the only file that writes a colour value (ENG-374).
 * `tailwind.config.js` builds its colour tokens from it and `global.css` mirrors the scheme values as HSL, so keep
 * this file free of imports: Tailwind loads it in Node.
 */

export const PLUM = {
  50: '#F5F0FF',
  100: '#EBE1FF',
  300: '#B69CFF',
  500: '#7C4DFF',
  600: '#6A35F0',
  700: '#5524C9',
  900: '#26124F',
} as const;
export const EMBER = { 400: '#FF7A59', 500: '#FF5A5F', rose: '#F43F73', orange: '#FF8A3D' } as const;

/** Colours that mean the same in light and dark. */
export const COLORS = {
  white: '#FFFFFF',
  black: '#000000',
  like: '#10B981',
  pass: '#F43F5E',
  superlike: '#3B82F6',
  boost: '#A855F7',
  gold: '#F5B83D',
  rose: EMBER.rose,
  orange: EMBER.orange,
  plum: PLUM[600],
  /** Drop shadow under floating buttons (ink, in both schemes). */
  shadow: '#1B1530',
  /** Dark base of photo scrims. */
  scrim: '#0A0614',
  /** Facebook's own button blue (brand guideline). */
  facebook: '#1877F2',
} as const;

/** Scheme colours for props that take a colour; read them with `useThemeColors()`. */
export const SCHEMES = {
  light: {
    primary: PLUM[600],
    /** Plum for icons and active states: plum 600 on light, plum 300 on dark. */
    accent: PLUM[600],
    ink: '#1B1530',
    ink2: '#4B4360',
    muted: '#7A718B',
    line: '#ECE4DF',
    surface: '#FFFFFF',
    surface2: '#F6F1EE',
    canvas: '#FBF8F6',
  },
  dark: {
    primary: PLUM[500],
    accent: PLUM[300],
    ink: '#F4F0FA',
    ink2: '#CFC6DE',
    muted: '#9A90AD',
    line: '#2E2540',
    surface: '#1A1424',
    surface2: '#221A2F',
    canvas: '#110D19',
  },
} as const;

export const GRADIENTS = {
  /** The ember brand fill (buttons, logo), 135deg. */
  brand: [EMBER.rose, EMBER[500], EMBER.orange],
  /** Likes-you tile and the Gold plan. */
  gold: [COLORS.gold, EMBER.orange],
  plus: [PLUM[600], '#9B5CFF'],
  platinum: [SCHEMES.dark.muted, SCHEMES.light.ink2],
  /** The call screen background. */
  call: [PLUM[900], SCHEMES.dark.canvas],
  /** The "It's a match" background. */
  match: ['#2A1060', PLUM[600], EMBER.rose],
  /** Bottom of a photo card, under the name. */
  scrim: ['rgba(10,6,20,0)', 'rgba(10,6,20,0.85)'],
} as const;

/** `#RRGGBB` at `opacity` (0..1) as `#RRGGBBAA`. */
export function withAlpha(hex: string, opacity: number): string {
  return `${hex}${Math.round(opacity * 255)
    .toString(16)
    .padStart(2, '0')
    .toUpperCase()}`;
}
